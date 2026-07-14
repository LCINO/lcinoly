-- Task 2: add a nullable primary-language subtag column to clicks and extend
-- the log_click RPC with a defaulted _language parameter so the
-- log-click-advanced edge function can pass an Accept-Language-derived value.
-- The new parameter is additive (DEFAULT NULL), keeping all existing 10-arg
-- callers working unchanged.

ALTER TABLE public.clicks ADD COLUMN IF NOT EXISTS language text;

CREATE OR REPLACE FUNCTION public.log_click(
  _short_code text,
  _user_agent text DEFAULT NULL::text,
  _referrer text DEFAULT NULL::text,
  _ip_hash text DEFAULT NULL::text,
  p_device_type text DEFAULT NULL::text,
  p_browser text DEFAULT NULL::text,
  p_os text DEFAULT NULL::text,
  p_country text DEFAULT NULL::text,
  p_city text DEFAULT NULL::text,
  p_domain_id uuid DEFAULT NULL::uuid,
  p_language text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_link_id uuid;
BEGIN
  SELECT id INTO v_link_id FROM public.links
  WHERE short_code = _short_code
    AND domain_id IS NOT DISTINCT FROM p_domain_id
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;
  IF v_link_id IS NULL THEN RETURN; END IF;
  UPDATE public.links SET click_count = click_count + 1 WHERE id = v_link_id;
  INSERT INTO public.clicks (
    link_id, user_agent, referrer, ip_hash,
    device_type, browser, os, country, city, language
  ) VALUES (
    v_link_id, _user_agent, NULLIF(_referrer, ''), _ip_hash,
    p_device_type, p_browser, p_os, p_country, p_city, p_language
  );
END;
$function$;