
-- Add track_conversions to links
ALTER TABLE public.links ADD COLUMN IF NOT EXISTS track_conversions boolean NOT NULL DEFAULT false;

-- Add client_click_id to clicks
ALTER TABLE public.clicks ADD COLUMN IF NOT EXISTS client_click_id uuid;
CREATE INDEX IF NOT EXISTS clicks_client_click_id_idx ON public.clicks (client_click_id) WHERE client_click_id IS NOT NULL;

-- Conversion events table
CREATE TABLE IF NOT EXISTS public.conversion_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  client_click_id uuid,
  converted_at timestamptz NOT NULL DEFAULT now(),
  value numeric
);

CREATE INDEX IF NOT EXISTS conversion_events_link_id_idx ON public.conversion_events (link_id);
CREATE INDEX IF NOT EXISTS conversion_events_converted_at_idx ON public.conversion_events (converted_at);

GRANT SELECT ON public.conversion_events TO authenticated;
GRANT ALL ON public.conversion_events TO service_role;

ALTER TABLE public.conversion_events ENABLE ROW LEVEL SECURITY;

-- Owner-only SELECT: user can see conversion_events for their own links
CREATE POLICY "Owners can view conversion events"
ON public.conversion_events
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.links l
    WHERE l.id = conversion_events.link_id
      AND l.user_id = auth.uid()
  )
);

-- Update get_link_for_redirect to include track_conversions
DROP FUNCTION IF EXISTS public.get_link_for_redirect(text, uuid);
CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text, p_domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(original_url text, is_active boolean, expires_at timestamp with time zone, has_password boolean, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text, track_conversions boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    CASE WHEN l.password_hash IS NULL THEN l.original_url ELSE NULL END AS original_url,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL) AS has_password,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_1 ELSE NULL END AS backup_url_1,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_2 ELSE NULL END AS backup_url_2,
    l.fb_pixel_id,
    l.google_ads_id,
    l.track_conversions
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.domain_id IS NOT DISTINCT FROM p_domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;

-- Extend log_click to accept client_click_id
CREATE OR REPLACE FUNCTION public.log_click(_short_code text, _user_agent text DEFAULT NULL::text, _referrer text DEFAULT NULL::text, _ip_hash text DEFAULT NULL::text, p_device_type text DEFAULT NULL::text, p_browser text DEFAULT NULL::text, p_os text DEFAULT NULL::text, p_country text DEFAULT NULL::text, p_city text DEFAULT NULL::text, p_domain_id uuid DEFAULT NULL::uuid, p_language text DEFAULT NULL::text, p_client_click_id uuid DEFAULT NULL::uuid)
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
    device_type, browser, os, country, city, language, client_click_id
  ) VALUES (
    v_link_id, _user_agent, NULLIF(_referrer, ''), _ip_hash,
    p_device_type, p_browser, p_os, p_country, p_city, p_language, p_client_click_id
  );
END;
$function$;

-- Verify_link_password_with_backups returning track_conversions too
DROP FUNCTION IF EXISTS public.verify_link_password_with_backups(text, text, uuid);
CREATE OR REPLACE FUNCTION public.verify_link_password_with_backups(_short_code text, _password text, _domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(original_url text, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text, track_conversions boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hash text; v_url text; v_b1 text; v_b2 text; v_fb text; v_ga text; v_tc boolean;
BEGIN
  SELECT l.password_hash, l.original_url, l.backup_url_1, l.backup_url_2, l.fb_pixel_id, l.google_ads_id, l.track_conversions
    INTO v_hash, v_url, v_b1, v_b2, v_fb, v_ga, v_tc
  FROM public.links l
  WHERE l.short_code = _short_code
    AND l.domain_id IS NOT DISTINCT FROM _domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
  IF v_hash IS NULL OR _password IS NULL THEN RETURN; END IF;
  IF extensions.crypt(_password, v_hash) = v_hash THEN
    original_url := v_url; backup_url_1 := v_b1; backup_url_2 := v_b2; fb_pixel_id := v_fb; google_ads_id := v_ga; track_conversions := v_tc;
    RETURN NEXT;
  END IF;
END;
$function$;
