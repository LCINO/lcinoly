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

  -- Admin bypass: users with the admin role are exempt from per-user rate limits.
  IF public.has_role(v_user, 'admin'::app_role) THEN
    RETURN true;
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