
-- 1) Hostname → verified domain id (public, used by the redirect route)
CREATE OR REPLACE FUNCTION public.get_domain_id_by_hostname(_host text)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.custom_domains
  WHERE lower(domain) = lower(_host)
    AND verification_status = 'verified'
  LIMIT 1;
$$;

-- 2) get_link_for_redirect
DROP FUNCTION IF EXISTS public.get_link_for_redirect(text);
CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text, p_domain_id uuid DEFAULT NULL)
RETURNS TABLE(original_url text, is_active boolean, expires_at timestamptz, has_password boolean, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    CASE WHEN l.password_hash IS NULL THEN l.original_url ELSE NULL END AS original_url,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL) AS has_password,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_1 ELSE NULL END AS backup_url_1,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_2 ELSE NULL END AS backup_url_2,
    l.fb_pixel_id,
    l.google_ads_id
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.domain_id IS NOT DISTINCT FROM p_domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$$;

-- 3) get_bio_page
DROP FUNCTION IF EXISTS public.get_bio_page(text);
CREATE OR REPLACE FUNCTION public.get_bio_page(_username text, _domain_id uuid DEFAULT NULL)
RETURNS TABLE(
  display_name text, avatar_url text, bio_text text, username text,
  link_id uuid, link_title text, short_code text, original_url text, display_order integer,
  theme_preset text, background_color text, gradient_color text, background_image_url text,
  text_color text, font_family text, display_template text,
  facebook_pixel_id text, google_analytics_id text,
  show_cookie_consent boolean, show_adult_warning boolean, show_verified_icon boolean, show_share_button boolean,
  show_header boolean, show_footer boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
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

-- 4) get_bio_page_blocks
DROP FUNCTION IF EXISTS public.get_bio_page_blocks(text);
CREATE OR REPLACE FUNCTION public.get_bio_page_blocks(_username text, _domain_id uuid DEFAULT NULL)
RETURNS TABLE(id uuid, block_type text, config jsonb, display_order integer, link_short_code text, link_original_url text, link_title text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH bp AS (
    SELECT b.id FROM public.bio_pages b
    WHERE b.username = lower(_username)
      AND b.domain_id IS NOT DISTINCT FROM _domain_id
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

-- 5) verify_link_password_with_backups
DROP FUNCTION IF EXISTS public.verify_link_password_with_backups(text, text);
CREATE OR REPLACE FUNCTION public.verify_link_password_with_backups(_short_code text, _password text, _domain_id uuid DEFAULT NULL)
RETURNS TABLE(original_url text, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_hash text; v_url text; v_b1 text; v_b2 text; v_fb text; v_ga text;
BEGIN
  SELECT l.password_hash, l.original_url, l.backup_url_1, l.backup_url_2, l.fb_pixel_id, l.google_ads_id
    INTO v_hash, v_url, v_b1, v_b2, v_fb, v_ga
  FROM public.links l
  WHERE l.short_code = _short_code
    AND l.domain_id IS NOT DISTINCT FROM _domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
  IF v_hash IS NULL OR _password IS NULL THEN RETURN; END IF;
  IF extensions.crypt(_password, v_hash) = v_hash THEN
    original_url := v_url; backup_url_1 := v_b1; backup_url_2 := v_b2; fb_pixel_id := v_fb; google_ads_id := v_ga;
    RETURN NEXT;
  END IF;
END;
$$;

-- 6) log_bio_page_view
DROP FUNCTION IF EXISTS public.log_bio_page_view(text);
CREATE OR REPLACE FUNCTION public.log_bio_page_view(_username text, _domain_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.bio_pages
  WHERE username = lower(_username)
    AND domain_id IS NOT DISTINCT FROM _domain_id
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;
  IF v_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.bio_page_views (bio_page_id) VALUES (v_id);
END;
$$;

-- 7) is_short_code_available (domain-scoped)
DROP FUNCTION IF EXISTS public.is_short_code_available(text, uuid);
CREATE OR REPLACE FUNCTION public.is_short_code_available(_code text, _exclude_link_id uuid DEFAULT NULL, _domain_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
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
  );
$$;

-- 8) is_username_available (domain-scoped)
DROP FUNCTION IF EXISTS public.is_username_available(text, uuid);
CREATE OR REPLACE FUNCTION public.is_username_available(_username text, _exclude_bio_page_id uuid DEFAULT NULL, _domain_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_username)
      AND domain_id IS NOT DISTINCT FROM _domain_id
      AND (_exclude_bio_page_id IS NULL OR id <> _exclude_bio_page_id)
  ) AND NOT EXISTS (
    SELECT 1 FROM public.links
    WHERE lower(short_code) = lower(_username)
      AND domain_id IS NOT DISTINCT FROM _domain_id
  );
$$;

-- 9) log_click (domain-scoped). Drop both old overloads.
DROP FUNCTION IF EXISTS public.log_click(text, text, text, text);
DROP FUNCTION IF EXISTS public.log_click(text, text, text, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.log_click(
  _short_code text,
  _user_agent text DEFAULT NULL,
  _referrer text DEFAULT NULL,
  _ip_hash text DEFAULT NULL,
  p_device_type text DEFAULT NULL,
  p_browser text DEFAULT NULL,
  p_os text DEFAULT NULL,
  p_country text DEFAULT NULL,
  p_city text DEFAULT NULL,
  p_domain_id uuid DEFAULT NULL
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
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
    device_type, browser, os, country, city
  ) VALUES (
    v_link_id, _user_agent, NULLIF(_referrer, ''), _ip_hash,
    p_device_type, p_browser, p_os, p_country, p_city
  );
END;
$$;
