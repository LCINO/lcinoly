ALTER TABLE public.bio_pages
  ADD COLUMN IF NOT EXISTS brand_hover_enabled boolean NOT NULL DEFAULT true;

DROP FUNCTION IF EXISTS public.get_bio_page(text, uuid, boolean);

CREATE OR REPLACE FUNCTION public.get_bio_page(_username text, _domain_id uuid DEFAULT NULL::uuid, _use_subdomain boolean DEFAULT false)
 RETURNS TABLE(display_name text, avatar_url text, bio_text text, username text, link_id uuid, link_title text, short_code text, original_url text, display_order integer, theme_preset text, background_color text, gradient_color text, background_image_url text, text_color text, font_family text, display_template text, facebook_pixel_id text, google_analytics_id text, show_cookie_consent boolean, show_adult_warning boolean, show_verified_icon boolean, show_share_button boolean, show_header boolean, show_footer boolean, brand_hover_enabled boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH bp AS (
    SELECT b.id, b.user_id, b.username, b.bio_text,
           COALESCE(NULLIF(b.display_name, ''), p.display_name) AS display_name,
           COALESCE(NULLIF(b.avatar_url, ''), p.avatar_url) AS avatar_url,
           b.theme_preset, b.background_color, b.gradient_color, b.background_image_url,
           b.text_color, b.font_family, b.display_template,
           b.facebook_pixel_id, b.google_analytics_id,
           b.show_cookie_consent, b.show_adult_warning, b.show_verified_icon, b.show_share_button,
           b.show_header, b.show_footer, b.brand_hover_enabled
    FROM public.bio_pages b
    LEFT JOIN public.profiles p ON p.user_id = b.user_id
    WHERE b.username = lower(_username)
      AND b.domain_id IS NOT DISTINCT FROM _domain_id
      AND b.use_subdomain = _use_subdomain
      AND (b.expires_at IS NULL OR b.expires_at > now())
    LIMIT 1
  )
  SELECT bp.display_name, bp.avatar_url, bp.bio_text, bp.username,
    l.id AS link_id, l.title AS link_title, l.short_code, l.original_url, bl.display_order,
    bp.theme_preset, bp.background_color, bp.gradient_color, bp.background_image_url,
    bp.text_color, bp.font_family, bp.display_template,
    bp.facebook_pixel_id, bp.google_analytics_id,
    bp.show_cookie_consent, bp.show_adult_warning, bp.show_verified_icon, bp.show_share_button,
    bp.show_header, bp.show_footer, bp.brand_hover_enabled
  FROM bp
  LEFT JOIN public.bio_links bl ON bl.bio_page_id = bp.id
  LEFT JOIN public.links l ON l.id = bl.link_id AND l.is_active = true
  ORDER BY bl.display_order NULLS LAST, l.created_at;
$function$;