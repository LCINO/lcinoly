
-- 1) Add cloaking + CTA banner columns to links
ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS cloaking_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cta_banner_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cta_banner_logo_url text,
  ADD COLUMN IF NOT EXISTS cta_banner_text text,
  ADD COLUMN IF NOT EXISTS cta_banner_redirect_url text,
  ADD COLUMN IF NOT EXISTS cta_banner_bg_color text,
  ADD COLUMN IF NOT EXISTS cta_banner_text_color text,
  ADD COLUMN IF NOT EXISTS cta_banner_position text;

ALTER TABLE public.links
  DROP CONSTRAINT IF EXISTS links_cta_banner_position_check;
ALTER TABLE public.links
  ADD CONSTRAINT links_cta_banner_position_check
  CHECK (cta_banner_position IS NULL OR cta_banner_position IN ('bottom_right','top_header','bottom_left'));

-- 2) Extend get_link_for_redirect to expose cloaking + banner fields
DROP FUNCTION IF EXISTS public.get_link_for_redirect(text, uuid);
CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text, p_domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(
   original_url text, is_active boolean, expires_at timestamp with time zone,
   has_password boolean, backup_url_1 text, backup_url_2 text,
   fb_pixel_id text, google_ads_id text, ga_measurement_id text, track_conversions boolean,
   utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
   not_yet_active boolean, link_id uuid, has_redirect_rules boolean,
   cloaking_enabled boolean, cta_banner_enabled boolean,
   cta_banner_logo_url text, cta_banner_text text, cta_banner_redirect_url text,
   cta_banner_bg_color text, cta_banner_text_color text, cta_banner_position text
 )
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.original_url ELSE NULL END,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL),
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_1 ELSE NULL END,
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_2 ELSE NULL END,
    l.fb_pixel_id, l.google_ads_id, l.ga_measurement_id, l.track_conversions,
    l.utm_source, l.utm_medium, l.utm_campaign, l.utm_term, l.utm_content,
    (l.starts_at IS NOT NULL AND l.starts_at > now()),
    l.id,
    COALESCE(l.has_redirect_rules, false),
    COALESCE(l.cloaking_enabled, false),
    COALESCE(l.cta_banner_enabled, false),
    l.cta_banner_logo_url, l.cta_banner_text, l.cta_banner_redirect_url,
    l.cta_banner_bg_color, l.cta_banner_text_color, l.cta_banner_position
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.domain_id IS NOT DISTINCT FROM p_domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;
