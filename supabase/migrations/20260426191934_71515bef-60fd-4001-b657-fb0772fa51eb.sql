-- Table to track the active device per user
CREATE TABLE public.user_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  device_id text NOT NULL,
  user_agent text,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own device"
  ON public.user_devices
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins view all devices"
  ON public.user_devices
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins manage devices"
  ON public.user_devices
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_user_devices_updated_at
  BEFORE UPDATE ON public.user_devices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Returns: { status: 'ok' | 'denied', wait_hours: numeric }
-- status='ok' when device matches, no device exists, or previous device idle ≥ 48h
-- status='denied' otherwise; wait_hours indicates remaining lock time
CREATE OR REPLACE FUNCTION public.claim_device(
  _user_id uuid,
  _device_id text,
  _user_agent text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing public.user_devices%ROWTYPE;
  hours_since numeric;
  remaining numeric;
BEGIN
  SELECT * INTO existing FROM public.user_devices WHERE user_id = _user_id;

  IF NOT FOUND THEN
    INSERT INTO public.user_devices (user_id, device_id, user_agent, claimed_at, last_seen_at)
    VALUES (_user_id, _device_id, _user_agent, now(), now());
    RETURN jsonb_build_object('status','ok','wait_hours',0);
  END IF;

  IF existing.device_id = _device_id THEN
    UPDATE public.user_devices
      SET last_seen_at = now(), user_agent = COALESCE(_user_agent, user_agent)
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',0);
  END IF;

  hours_since := EXTRACT(EPOCH FROM (now() - existing.last_seen_at)) / 3600.0;

  IF hours_since >= 48 THEN
    UPDATE public.user_devices
      SET device_id = _device_id,
          user_agent = _user_agent,
          claimed_at = now(),
          last_seen_at = now()
      WHERE user_id = _user_id;
    RETURN jsonb_build_object('status','ok','wait_hours',0);
  END IF;

  remaining := 48 - hours_since;
  RETURN jsonb_build_object('status','denied','wait_hours', round(remaining::numeric, 1));
END;
$$;