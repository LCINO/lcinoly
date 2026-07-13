
-- 1) Add column
ALTER TABLE public.bio_pages
  ADD COLUMN IF NOT EXISTS use_subdomain boolean NOT NULL DEFAULT false;

-- 2) is_short_code_available: cross-check with bio_pages only for root-path (use_subdomain = false) bios.
CREATE OR REPLACE FUNCTION public.is_short_code_available(
  _code text,
  _exclude_link_id uuid DEFAULT NULL::uuid,
  _domain_id uuid DEFAULT NULL::uuid
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.links
    WHERE short_code = _code
      AND domain_id IS NOT DISTINCT FROM _domain_id
      AND (_exclude_link_id IS NULL OR id <> _exclude_link_id)
  ) AND NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_code)
      AND domain_id IS NOT DISTINCT FROM _domain_id
      AND use_subdomain = false
  );
$$;

-- 3) is_username_available: gains a _use_subdomain param.
--    - Root-path bio (use_subdomain=false): must not collide with links on the same domain.
--    - Subdomain-style bio (use_subdomain=true): links cross-check is skipped (different host).
--    Self-collision with other bio_pages on the same domain is always enforced regardless of style,
--    to keep username uniqueness simple and avoid confusion.
CREATE OR REPLACE FUNCTION public.is_username_available(
  _username text,
  _exclude_bio_page_id uuid DEFAULT NULL::uuid,
  _domain_id uuid DEFAULT NULL::uuid,
  _use_subdomain boolean DEFAULT false
)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_username)
      AND domain_id IS NOT DISTINCT FROM _domain_id
      AND (_exclude_bio_page_id IS NULL OR id <> _exclude_bio_page_id)
  ) AND (
    _use_subdomain = true
    OR NOT EXISTS (
      SELECT 1 FROM public.links
      WHERE lower(short_code) = lower(_username)
        AND domain_id IS NOT DISTINCT FROM _domain_id
    )
  );
$$;

-- 4) get_bio_page: adds _use_subdomain filter (default false).
CREATE OR REPLACE FUNCTION public.get_bio_page(
  _username text,
  _domain_id uuid DEFAULT NULL::uuid,
  _use_subdomain boolean DEFAULT false
)
RETURNS TABLE(display_name text, avatar_url text, bio_text text, username text, link_id uuid, link_title text, short_code text, original_url text, display_order integer, theme_preset text, background_color text, gradient_color text, background_image_url text, text_color text, font_family text, display_template text, facebook_pixel_id text, google_analytics_id text, show_cookie_consent boolean, show_adult_warning boolean, show_verified_icon boolean, show_share_button boolean, show_header boolean, show_footer boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH bp AS (
    SELECT b.id, b.user_id, b.username, b.bio_text,
           COALESCE(NULLIF(b.display_name, ''), p.display_name) AS display_name,
           COALESCE(NULLIF(b.avatar_url, ''), p.avatar_url) AS avatar_url,
           b.theme_preset, b.background_color, b.gradient_color, b.background_image_url,
           b.text_color, b.font_family, b.display_template,
           b.facebook_pixel_id, b.google_analytics_id,
           b.show_cookie_consent, b.show_adult_warning, b.show_verified_icon, b.show_share_button,
           b.show_header, b.show_footer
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
    bp.show_header, bp.show_footer
  FROM bp
  LEFT JOIN public.bio_links bl ON bl.bio_page_id = bp.id
  LEFT JOIN public.links l ON l.id = bl.link_id AND l.is_active = true
  ORDER BY bl.display_order NULLS LAST, l.created_at;
$$;

-- 5) get_bio_page_blocks: adds _use_subdomain filter.
CREATE OR REPLACE FUNCTION public.get_bio_page_blocks(
  _username text,
  _domain_id uuid DEFAULT NULL::uuid,
  _use_subdomain boolean DEFAULT false
)
RETURNS TABLE(id uuid, block_type text, config jsonb, display_order integer, link_short_code text, link_original_url text, link_title text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH bp AS (
    SELECT b.id FROM public.bio_pages b
    WHERE b.username = lower(_username)
      AND b.domain_id IS NOT DISTINCT FROM _domain_id
      AND b.use_subdomain = _use_subdomain
      AND (b.expires_at IS NULL OR b.expires_at > now())
    LIMIT 1
  )
  SELECT bpb.id, bpb.block_type, bpb.config, bpb.display_order,
    l.short_code, l.original_url, l.title
  FROM public.bio_page_blocks bpb
  JOIN bp ON bp.id = bpb.bio_page_id
  LEFT JOIN public.links l
    ON l.id = NULLIF(bpb.config->>'link_id','')::uuid
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  ORDER BY bpb.display_order, bpb.created_at;
$$;

-- 6) log_bio_page_view: adds _use_subdomain filter.
CREATE OR REPLACE FUNCTION public.log_bio_page_view(
  _username text,
  _domain_id uuid DEFAULT NULL::uuid,
  _use_subdomain boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.bio_pages
  WHERE username = lower(_username)
    AND domain_id IS NOT DISTINCT FROM _domain_id
    AND use_subdomain = _use_subdomain
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;
  IF v_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.bio_page_views (bio_page_id) VALUES (v_id);
END;
$$;
