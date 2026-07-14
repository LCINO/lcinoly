
ALTER TABLE public.links ADD COLUMN IF NOT EXISTS ga_measurement_id text;

DROP FUNCTION IF EXISTS public.get_link_for_redirect(text, uuid);

CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text, p_domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(original_url text, is_active boolean, expires_at timestamp with time zone, has_password boolean, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text, ga_measurement_id text, track_conversions boolean, utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text, not_yet_active boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.original_url ELSE NULL END,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL),
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_1 ELSE NULL END,
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_2 ELSE NULL END,
    l.fb_pixel_id,
    l.google_ads_id,
    l.ga_measurement_id,
    l.track_conversions,
    l.utm_source,
    l.utm_medium,
    l.utm_campaign,
    l.utm_term,
    l.utm_content,
    (l.starts_at IS NOT NULL AND l.starts_at > now())
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.domain_id IS NOT DISTINCT FROM p_domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;

DROP FUNCTION IF EXISTS public.verify_link_password_with_backups(text, text, uuid);

CREATE OR REPLACE FUNCTION public.verify_link_password_with_backups(_short_code text, _password text, _domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(original_url text, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text, ga_measurement_id text, track_conversions boolean, utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hash text; v_url text; v_b1 text; v_b2 text; v_fb text; v_ga text; v_g4 text; v_tc boolean;
  v_us text; v_um text; v_uc text; v_ut text; v_uco text; v_starts timestamptz;
BEGIN
  SELECT l.password_hash, l.original_url, l.backup_url_1, l.backup_url_2, l.fb_pixel_id, l.google_ads_id, l.ga_measurement_id, l.track_conversions,
         l.utm_source, l.utm_medium, l.utm_campaign, l.utm_term, l.utm_content, l.starts_at
    INTO v_hash, v_url, v_b1, v_b2, v_fb, v_ga, v_g4, v_tc, v_us, v_um, v_uc, v_ut, v_uco, v_starts
  FROM public.links l
  WHERE l.short_code = _short_code
    AND l.domain_id IS NOT DISTINCT FROM _domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
  IF v_hash IS NULL OR _password IS NULL THEN RETURN; END IF;
  IF v_starts IS NOT NULL AND v_starts > now() THEN RETURN; END IF;
  IF extensions.crypt(_password, v_hash) = v_hash THEN
    original_url := v_url; backup_url_1 := v_b1; backup_url_2 := v_b2;
    fb_pixel_id := v_fb; google_ads_id := v_ga; ga_measurement_id := v_g4; track_conversions := v_tc;
    utm_source := v_us; utm_medium := v_um; utm_campaign := v_uc; utm_term := v_ut; utm_content := v_uco;
    RETURN NEXT;
  END IF;
END;
$function$;
