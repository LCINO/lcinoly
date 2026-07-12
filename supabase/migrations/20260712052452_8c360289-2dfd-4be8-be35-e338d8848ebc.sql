-- Rate limit RPC for authenticated actions (e.g. link creation).
-- Returns true if the action is allowed AND logs it; false if the caller has hit the cap.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  _action_type text,
  _max_actions int,
  _window_seconds int
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RETURN false;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.rate_limit_logs
  WHERE user_id = v_user
    AND action_type = _action_type
    AND created_at > now() - make_interval(secs => _window_seconds);

  IF v_count >= _max_actions THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_logs (user_id, action_type)
  VALUES (v_user, _action_type);

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, int, int) TO authenticated;

-- Rate limit RPC for anonymous redirects, keyed by client-supplied ip_hash.
CREATE OR REPLACE FUNCTION public.check_redirect_rate_limit(
  _ip_hash text,
  _max_actions int DEFAULT 60,
  _window_seconds int DEFAULT 60
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
BEGIN
  -- If we don't have a stable key, don't rate limit — fail open.
  IF _ip_hash IS NULL OR length(_ip_hash) = 0 THEN
    RETURN true;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.rate_limit_logs
  WHERE ip_hash = _ip_hash
    AND action_type = 'redirect'
    AND created_at > now() - make_interval(secs => _window_seconds);

  IF v_count >= _max_actions THEN
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_logs (ip_hash, action_type)
  VALUES (_ip_hash, 'redirect');

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_redirect_rate_limit(text, int, int) TO anon, authenticated;
