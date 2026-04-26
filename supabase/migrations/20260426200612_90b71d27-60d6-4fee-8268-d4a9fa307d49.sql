
-- Ensure pgcrypto is available (provides gen_random_bytes)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Recreate claim_device using extensions.gen_random_bytes to avoid search_path issues
CREATE OR REPLACE FUNCTION public.claim_device(_user_id uuid, _device_id text, _user_agent text, _device_token text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  existing public.user_devices%ROWTYPE;
  hours_since numeric;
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

  IF NOT FOUND THEN
    new_token := encode(extensions.gen_random_bytes(32), 'hex');
    INSERT INTO public.user_devices (user_id, device_id, user_agent, device_token, claimed_at, last_seen_at)
    VALUES (_user_id, _device_id, _user_agent, new_token, now(), now());
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',new_token);
  END IF;

  IF existing.device_id = _device_id
     AND existing.device_token IS NOT NULL
     AND _device_token IS NOT NULL
     AND existing.device_token = _device_token THEN
    UPDATE public.user_devices
      SET last_seen_at = now(), user_agent = COALESCE(_user_agent, user_agent)
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',0,'token',existing.device_token);
  END IF;

  hours_since := EXTRACT(EPOCH FROM (now() - existing.last_seen_at)) / 3600.0;

  IF hours_since >= 48 THEN
    new_token := encode(extensions.gen_random_bytes(32), 'hex');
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
