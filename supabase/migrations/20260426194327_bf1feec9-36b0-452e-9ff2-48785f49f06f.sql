
-- Returns the current device lock status for the authenticated user
CREATE OR REPLACE FUNCTION public.get_device_status(_device_id text DEFAULT NULL, _device_token text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean;
  existing public.user_devices%ROWTYPE;
  hours_since numeric;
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
      'admin', true,
      'locked', false,
      'has_device', false,
      'wait_hours', 0,
      'same_device', true,
      'last_seen_at', NULL,
      'user_agent', NULL
    );
  END IF;

  SELECT * INTO existing FROM public.user_devices WHERE user_id = uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'admin', false,
      'locked', false,
      'has_device', false,
      'wait_hours', 0,
      'same_device', false,
      'last_seen_at', NULL,
      'user_agent', NULL
    );
  END IF;

  same_device := (
    _device_id IS NOT NULL
    AND _device_token IS NOT NULL
    AND existing.device_id = _device_id
    AND existing.device_token IS NOT NULL
    AND existing.device_token = _device_token
  );

  IF same_device THEN
    RETURN jsonb_build_object(
      'admin', false,
      'locked', false,
      'has_device', true,
      'wait_hours', 0,
      'same_device', true,
      'last_seen_at', existing.last_seen_at,
      'user_agent', existing.user_agent
    );
  END IF;

  hours_since := EXTRACT(EPOCH FROM (now() - existing.last_seen_at)) / 3600.0;

  IF hours_since >= 48 THEN
    RETURN jsonb_build_object(
      'admin', false,
      'locked', false,
      'has_device', true,
      'wait_hours', 0,
      'same_device', false,
      'last_seen_at', existing.last_seen_at,
      'user_agent', existing.user_agent
    );
  END IF;

  remaining := 48 - hours_since;
  RETURN jsonb_build_object(
    'admin', false,
    'locked', true,
    'has_device', true,
    'wait_hours', round(remaining::numeric, 2),
    'same_device', false,
    'last_seen_at', existing.last_seen_at,
    'user_agent', existing.user_agent
  );
END;
$function$;

-- Admin-only inspection of any user's device lock status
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
  hours_since numeric;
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

  hours_since := EXTRACT(EPOCH FROM (now() - existing.last_seen_at)) / 3600.0;

  IF hours_since >= 48 OR target_is_admin THEN
    remaining := 0;
  ELSE
    remaining := round((48 - hours_since)::numeric, 2);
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
