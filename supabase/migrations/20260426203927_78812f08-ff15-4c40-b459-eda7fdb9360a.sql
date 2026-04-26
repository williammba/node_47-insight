-- Lock the device starting from claimed_at (first sign-in), not last activity.
-- This ensures: on first login, the device is immediately bound for 48h before any switch is allowed.

CREATE OR REPLACE FUNCTION public.claim_device(_user_id uuid, _device_id text, _user_agent text, _device_token text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  existing public.user_devices%ROWTYPE;
  hours_since_claim numeric;
  remaining numeric;
  new_token text;
  is_admin boolean;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'admin'
  ) INTO is_admin;

  IF is_admin THEN
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',COALESCE(_device_token,''),'admin',true);
  END IF;

  SELECT * INTO existing FROM public.user_devices WHERE user_id = _user_id;

  -- First sign-in ever: immediately lock device, start 48h countdown from now.
  IF NOT FOUND THEN
    new_token := encode(extensions.gen_random_bytes(32), 'hex');
    INSERT INTO public.user_devices (user_id, device_id, user_agent, device_token, claimed_at, last_seen_at)
    VALUES (_user_id, _device_id, _user_agent, new_token, now(), now());
    RETURN jsonb_build_object('status','ok','wait_hours',48,'token',new_token);
  END IF;

  -- Same device (matching id + token): refresh last_seen_at but DO NOT reset claimed_at.
  IF existing.device_id = _device_id
     AND existing.device_token IS NOT NULL
     AND _device_token IS NOT NULL
     AND existing.device_token = _device_token THEN
    UPDATE public.user_devices
      SET last_seen_at = now(), user_agent = COALESCE(_user_agent, user_agent)
      WHERE user_id = _user_id;
    hours_since_claim := EXTRACT(EPOCH FROM (now() - existing.claimed_at)) / 3600.0;
    remaining := GREATEST(0, 48 - hours_since_claim);
    RETURN jsonb_build_object('status','ok','wait_hours',round(remaining::numeric,2),'token',existing.device_token);
  END IF;

  -- Different device: only allow switch if 48h have passed since the original claim.
  hours_since_claim := EXTRACT(EPOCH FROM (now() - existing.claimed_at)) / 3600.0;

  IF hours_since_claim >= 48 THEN
    new_token := encode(extensions.gen_random_bytes(32), 'hex');
    UPDATE public.user_devices
      SET device_id = _device_id,
          user_agent = _user_agent,
          device_token = new_token,
          claimed_at = now(),
          last_seen_at = now()
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',48,'token',new_token);
  END IF;

  remaining := 48 - hours_since_claim;
  RETURN jsonb_build_object('status','denied','wait_hours', round(remaining::numeric, 1));
END;
$function$;

-- Update get_device_status to also count from claimed_at, not last_seen_at.
CREATE OR REPLACE FUNCTION public.get_device_status(_device_id text DEFAULT NULL::text, _device_token text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean;
  existing public.user_devices%ROWTYPE;
  hours_since_claim numeric;
  remaining numeric;
  same_device boolean;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = uid AND role = 'admin'
  ) INTO is_admin;

  IF is_admin THEN
    RETURN jsonb_build_object(
      'admin', true, 'locked', false, 'has_device', false,
      'wait_hours', 0, 'same_device', true,
      'last_seen_at', NULL, 'user_agent', NULL, 'device_id', NULL
    );
  END IF;

  SELECT * INTO existing FROM public.user_devices WHERE user_id = uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'admin', false, 'locked', false, 'has_device', false,
      'wait_hours', 0, 'same_device', false,
      'last_seen_at', NULL, 'user_agent', NULL, 'device_id', NULL
    );
  END IF;

  same_device := (
    _device_id IS NOT NULL AND _device_token IS NOT NULL
    AND existing.device_id = _device_id
    AND existing.device_token IS NOT NULL
    AND existing.device_token = _device_token
  );

  hours_since_claim := EXTRACT(EPOCH FROM (now() - existing.claimed_at)) / 3600.0;
  remaining := GREATEST(0, 48 - hours_since_claim);

  IF same_device THEN
    RETURN jsonb_build_object(
      'admin', false, 'locked', false, 'has_device', true,
      'wait_hours', round(remaining::numeric, 2), 'same_device', true,
      'last_seen_at', existing.last_seen_at,
      'user_agent', existing.user_agent,
      'device_id', existing.device_id
    );
  END IF;

  IF hours_since_claim >= 48 THEN
    RETURN jsonb_build_object(
      'admin', false, 'locked', false, 'has_device', true,
      'wait_hours', 0, 'same_device', false,
      'last_seen_at', existing.last_seen_at,
      'user_agent', existing.user_agent,
      'device_id', existing.device_id
    );
  END IF;

  RETURN jsonb_build_object(
    'admin', false, 'locked', true, 'has_device', true,
    'wait_hours', round(remaining::numeric, 2), 'same_device', false,
    'last_seen_at', existing.last_seen_at,
    'user_agent', existing.user_agent,
    'device_id', existing.device_id
  );
END;
$function$;

-- Update admin status check to also use claimed_at.
CREATE OR REPLACE FUNCTION public.admin_get_device_status(_target_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  caller uuid := auth.uid();
  is_admin boolean;
  existing public.user_devices%ROWTYPE;
  hours_since_claim numeric;
  remaining numeric;
  target_is_admin boolean;
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = caller AND role = 'admin'
  ) INTO is_admin;
  IF NOT is_admin THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = _target_user_id AND role = 'admin'
  ) INTO target_is_admin;

  SELECT * INTO existing FROM public.user_devices WHERE user_id = _target_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'target_admin', target_is_admin,
      'has_device', false,
      'locked', false,
      'wait_hours', 0,
      'last_seen_at', NULL,
      'user_agent', NULL,
      'device_id', NULL
    );
  END IF;

  hours_since_claim := EXTRACT(EPOCH FROM (now() - existing.claimed_at)) / 3600.0;

  IF hours_since_claim >= 48 OR target_is_admin THEN
    remaining := 0;
  ELSE
    remaining := round((48 - hours_since_claim)::numeric, 2);
  END IF;

  RETURN jsonb_build_object(
    'target_admin', target_is_admin,
    'has_device', true,
    'locked', remaining > 0,
    'wait_hours', remaining,
    'last_seen_at', existing.last_seen_at,
    'user_agent', existing.user_agent,
    'device_id', existing.device_id
  );
END;
$function$;