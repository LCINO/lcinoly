
-- Enable pg_cron for scheduling
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Seed retention setting (default 365 days)
INSERT INTO public.app_settings (key, value_int)
VALUES ('click_data_retention_days', 365)
ON CONFLICT (key) DO NOTHING;

-- Cleanup function
CREATE OR REPLACE FUNCTION public.cleanup_old_clicks()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer;
  v_deleted integer := 0;
BEGIN
  SELECT value_int INTO v_days
  FROM public.app_settings
  WHERE key = 'click_data_retention_days'
  LIMIT 1;

  -- NULL or 0 => keep forever
  IF v_days IS NULL OR v_days <= 0 THEN
    RETURN 0;
  END IF;

  DELETE FROM public.clicks
  WHERE clicked_at < now() - make_interval(days => v_days);

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_clicks() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_old_clicks() TO service_role;

-- Schedule daily at 03:15 UTC
SELECT cron.schedule(
  'cleanup-old-clicks-daily',
  '15 3 * * *',
  $$SELECT public.cleanup_old_clicks();$$
);
