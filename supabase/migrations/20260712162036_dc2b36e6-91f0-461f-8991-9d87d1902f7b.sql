
-- 1. session_id on pwa_install_events
ALTER TABLE public.pwa_install_events
  ADD COLUMN IF NOT EXISTS session_id TEXT;

CREATE INDEX IF NOT EXISTS pwa_install_events_user_id_idx
  ON public.pwa_install_events (user_id);
CREATE INDEX IF NOT EXISTS pwa_install_events_session_id_idx
  ON public.pwa_install_events (session_id);

-- 2. pwa_installed_visits: daily unique visits from installed users
CREATE TABLE IF NOT EXISTS public.pwa_installed_visits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visited_on DATE NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, visited_on)
);

GRANT INSERT ON public.pwa_installed_visits TO authenticated;
GRANT SELECT ON public.pwa_installed_visits TO authenticated;
GRANT ALL ON public.pwa_installed_visits TO service_role;

ALTER TABLE public.pwa_installed_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log their own installed visits"
  ON public.pwa_installed_visits
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view installed visits"
  ON public.pwa_installed_visits
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS pwa_installed_visits_user_id_idx
  ON public.pwa_installed_visits (user_id);
CREATE INDEX IF NOT EXISTS pwa_installed_visits_visited_on_idx
  ON public.pwa_installed_visits (visited_on DESC);

-- 3. Admin analytics functions

CREATE OR REPLACE FUNCTION public.admin_pwa_event_counts(_start TIMESTAMPTZ, _end TIMESTAMPTZ)
RETURNS TABLE(event TEXT, count BIGINT)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT e.event, count(*)::bigint
  FROM public.pwa_install_events e
  WHERE e.created_at >= _start AND e.created_at < _end
  GROUP BY e.event
  ORDER BY e.event;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_pwa_daily_events(_start TIMESTAMPTZ, _end TIMESTAMPTZ)
RETURNS TABLE(day DATE, event TEXT, count BIGINT)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT (e.created_at AT TIME ZONE 'utc')::date AS day, e.event, count(*)::bigint
  FROM public.pwa_install_events e
  WHERE e.created_at >= _start AND e.created_at < _end
  GROUP BY 1, 2
  ORDER BY 1 ASC, 2 ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_pwa_return_rates()
RETURNS TABLE(window_days INT, installed_users BIGINT, returned_users BIGINT, rate NUMERIC)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH installs AS (
    SELECT e.user_id, min(e.created_at) AS installed_at
    FROM public.pwa_install_events e
    WHERE e.event = 'installed' AND e.user_id IS NOT NULL
    GROUP BY e.user_id
  ),
  windows AS (
    SELECT unnest(ARRAY[1, 7, 30]) AS w
  ),
  eligible AS (
    SELECT w.w AS window_days, count(*) AS installed_users
    FROM windows w
    JOIN installs i ON i.installed_at <= now() - make_interval(days => w.w)
    GROUP BY w.w
  ),
  returned AS (
    SELECT w.w AS window_days, count(DISTINCT i.user_id) AS returned_users
    FROM windows w
    JOIN installs i ON i.installed_at <= now() - make_interval(days => w.w)
    JOIN public.pwa_installed_visits v
      ON v.user_id = i.user_id
     AND v.first_seen_at > i.installed_at
     AND v.first_seen_at <= i.installed_at + make_interval(days => w.w)
    GROUP BY w.w
  )
  SELECT
    e.window_days,
    e.installed_users,
    COALESCE(r.returned_users, 0),
    CASE WHEN e.installed_users = 0 THEN 0
         ELSE round((COALESCE(r.returned_users, 0)::numeric / e.installed_users) * 100, 2)
    END AS rate
  FROM eligible e
  LEFT JOIN returned r ON r.window_days = e.window_days
  ORDER BY e.window_days;
END;
$$;

CREATE OR REPLACE FUNCTION public.pwa_last_dismissed_at()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT max(created_at)
  FROM public.pwa_install_events
  WHERE user_id = auth.uid()
    AND event = 'prompt_dismissed';
$$;

REVOKE ALL ON FUNCTION public.pwa_last_dismissed_at() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pwa_last_dismissed_at() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_pwa_event_counts(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pwa_event_counts(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_pwa_daily_events(TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pwa_daily_events(TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_pwa_return_rates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pwa_return_rates() TO authenticated;
