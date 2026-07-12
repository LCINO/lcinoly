
-- 1) Track blocked attempts so we can chart violations
ALTER TABLE public.rate_limit_logs
  ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS rate_limit_logs_action_created_idx
  ON public.rate_limit_logs (action_type, created_at DESC);

-- 2) Update the create-link limiter to also log blocked attempts
CREATE OR REPLACE FUNCTION public.check_rate_limit(_action_type text, _max_actions integer, _window_seconds integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    AND blocked = false
    AND created_at > now() - make_interval(secs => _window_seconds);

  IF v_count >= _max_actions THEN
    INSERT INTO public.rate_limit_logs (user_id, action_type, blocked)
    VALUES (v_user, _action_type, true);
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_logs (user_id, action_type, blocked)
  VALUES (v_user, _action_type, false);

  RETURN true;
END;
$function$;

-- 3) Same for the redirect limiter (ip_hash keyed)
CREATE OR REPLACE FUNCTION public.check_redirect_rate_limit(_ip_hash text, _max_actions integer DEFAULT 60, _window_seconds integer DEFAULT 60)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count int;
BEGIN
  IF _ip_hash IS NULL OR length(_ip_hash) = 0 THEN
    RETURN true;
  END IF;

  SELECT count(*) INTO v_count
  FROM public.rate_limit_logs
  WHERE ip_hash = _ip_hash
    AND action_type = 'redirect'
    AND blocked = false
    AND created_at > now() - make_interval(secs => _window_seconds);

  IF v_count >= _max_actions THEN
    INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
    VALUES (_ip_hash, 'redirect', true);
    RETURN false;
  END IF;

  INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
  VALUES (_ip_hash, 'redirect', false);

  RETURN true;
END;
$function$;

-- 4) Retry-after helpers — seconds until oldest allowed log in window ages out
CREATE OR REPLACE FUNCTION public.get_create_rate_retry_seconds(_action_type text, _window_seconds integer)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_oldest timestamptz;
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RETURN 0;
  END IF;
  SELECT min(created_at) INTO v_oldest
  FROM public.rate_limit_logs
  WHERE user_id = v_user
    AND action_type = _action_type
    AND blocked = false
    AND created_at > now() - make_interval(secs => _window_seconds);
  IF v_oldest IS NULL THEN RETURN 0; END IF;
  RETURN GREATEST(0, CEIL(EXTRACT(EPOCH FROM ((v_oldest + make_interval(secs => _window_seconds)) - now())))::int);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_redirect_rate_retry_seconds(_ip_hash text, _window_seconds integer)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_oldest timestamptz;
BEGIN
  IF _ip_hash IS NULL OR length(_ip_hash) = 0 THEN
    RETURN 0;
  END IF;
  SELECT min(created_at) INTO v_oldest
  FROM public.rate_limit_logs
  WHERE ip_hash = _ip_hash
    AND action_type = 'redirect'
    AND blocked = false
    AND created_at > now() - make_interval(secs => _window_seconds);
  IF v_oldest IS NULL THEN RETURN 0; END IF;
  RETURN GREATEST(0, CEIL(EXTRACT(EPOCH FROM ((v_oldest + make_interval(secs => _window_seconds)) - now())))::int);
END;
$function$;

-- 5) Admin-only aggregate for the usage chart
CREATE OR REPLACE FUNCTION public.admin_rate_limit_usage(_lookback_seconds integer, _bucket_seconds integer)
 RETURNS TABLE(action_type text, bucket_start timestamptz, allowed_count bigint, blocked_count bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT
    r.action_type,
    date_bin(make_interval(secs => _bucket_seconds), r.created_at, now() - make_interval(secs => _lookback_seconds)) AS bucket_start,
    count(*) FILTER (WHERE r.blocked = false) AS allowed_count,
    count(*) FILTER (WHERE r.blocked = true) AS blocked_count
  FROM public.rate_limit_logs r
  WHERE r.created_at > now() - make_interval(secs => _lookback_seconds)
  GROUP BY 1, 2
  ORDER BY 2 ASC;
END;
$function$;

-- 6) Admin RPCs for role management
CREATE OR REPLACE FUNCTION public.list_admin_users()
 RETURNS TABLE(user_id uuid, email text, created_at timestamptz)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT ur.user_id, u.email::text, ur.created_at
  FROM public.user_roles ur
  JOIN auth.users u ON u.id = ur.user_id
  WHERE ur.role = 'admin'::app_role
  ORDER BY ur.created_at ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.grant_admin_by_email(_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_target uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_target FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1;
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'no user with that email' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_target, 'admin'::app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN v_target;
END;
$function$;

CREATE OR REPLACE FUNCTION public.revoke_admin_by_user(_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin_count int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  IF _user_id = auth.uid() THEN
    RAISE EXCEPTION 'you cannot revoke your own admin role' USING ERRCODE = '22023';
  END IF;
  SELECT count(*) INTO v_admin_count FROM public.user_roles WHERE role = 'admin'::app_role;
  IF v_admin_count <= 1 THEN
    RAISE EXCEPTION 'cannot remove the last admin' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id AND role = 'admin'::app_role;
END;
$function$;
