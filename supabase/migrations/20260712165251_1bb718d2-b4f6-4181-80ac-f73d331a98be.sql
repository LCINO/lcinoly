-- Add nullable device/browser/OS/geo columns to clicks (no raw IP stored)
ALTER TABLE public.clicks
  ADD COLUMN IF NOT EXISTS device_type text,
  ADD COLUMN IF NOT EXISTS browser text,
  ADD COLUMN IF NOT EXISTS os text,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS city text;

-- Extend log_click with optional device/geo params. Backward compatible:
-- omitting the new args yields the same behavior as before (all NULL).
CREATE OR REPLACE FUNCTION public.log_click(
  _short_code text,
  _user_agent text DEFAULT NULL,
  _referrer text DEFAULT NULL,
  _ip_hash text DEFAULT NULL,
  p_device_type text DEFAULT NULL,
  p_browser text DEFAULT NULL,
  p_os text DEFAULT NULL,
  p_country text DEFAULT NULL,
  p_city text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_link_id uuid;
BEGIN
  SELECT id INTO v_link_id
  FROM public.links
  WHERE short_code = _short_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF v_link_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.links
  SET click_count = click_count + 1
  WHERE id = v_link_id;

  INSERT INTO public.clicks (
    link_id, user_agent, referrer, ip_hash,
    device_type, browser, os, country, city
  )
  VALUES (
    v_link_id, _user_agent, NULLIF(_referrer, ''), _ip_hash,
    p_device_type, p_browser, p_os, p_country, p_city
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.log_click(text, text, text, text, text, text, text, text, text)
  TO anon, authenticated, service_role;