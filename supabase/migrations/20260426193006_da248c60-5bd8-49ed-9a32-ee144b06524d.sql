-- Add server-signed token column for stronger device identity verification
ALTER TABLE public.user_devices
  ADD COLUMN IF NOT EXISTS device_token text;

-- Recreate claim_device with:
--  * Admin bypass (no restriction for admins)
--  * Server-signed device_token verification (clearing localStorage invalidates the device)
--  * 48h auto-rollover preserved
CREATE OR REPLACE FUNCTION public.claim_device(
  _user_id uuid,
  _device_id text,
  _user_agent text,
  _device_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  existing public.user_devices%ROWTYPE;
  hours_since numeric;
  remaining numeric;
  new_token text;
  is_admin boolean;
BEGIN
  -- Admins bypass all device restrictions and never get locked
  SELECT EXISTS(
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'admin'
  ) INTO is_admin;

  IF is_admin THEN
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',COALESCE(_device_token,''),'admin',true);
  END IF;

  SELECT * INTO existing FROM public.user_devices WHERE user_id = _user_id;

  -- No record yet → claim & issue new signed token
  IF NOT FOUND THEN
    new_token := encode(gen_random_bytes(32), 'hex');
    INSERT INTO public.user_devices (user_id, device_id, user_agent, device_token, claimed_at, last_seen_at)
    VALUES (_user_id, _device_id, _user_agent, new_token, now(), now());
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',new_token);
  END IF;

  -- Same device_id AND matching server-signed token → refresh last_seen
  IF existing.device_id = _device_id
     AND existing.device_token IS NOT NULL
     AND _device_token IS NOT NULL
     AND existing.device_token = _device_token THEN
    UPDATE public.user_devices
      SET last_seen_at = now(), user_agent = COALESCE(_user_agent, user_agent)
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',existing.device_token);
  END IF;

  -- Token mismatch / cleared localStorage / different device:
  -- Allow only after 48h of inactivity → re-issue a new token
  hours_since := EXTRACT(EPOCH FROM (now() - existing.last_seen_at)) / 3600.0;

  IF hours_since >= 48 THEN
    new_token := encode(gen_random_bytes(32), 'hex');
    UPDATE public.user_devices
      SET device_id = _device_id,
          user_agent = _user_agent,
          device_token = new_token,
          claimed_at = now(),
          last_seen_at = now()
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',new_token);
  END IF;

  remaining := 48 - hours_since;
  RETURN jsonb_build_object('status','denied','wait_hours', round(remaining::numeric, 1));
END;
$function$;

-- Admin-only: clear a user's device lock so they can sign in elsewhere immediately
CREATE OR REPLACE FUNCTION public.admin_reset_user_device(_target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  caller uuid := auth.uid();
  is_admin boolean;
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

  DELETE FROM public.user_devices WHERE user_id = _target_user_id;
  RETURN jsonb_build_object('ok', true);
END;
$function$;