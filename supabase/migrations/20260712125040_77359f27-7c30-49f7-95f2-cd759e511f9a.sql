
ALTER TABLE public.bio_pages
  ADD COLUMN IF NOT EXISTS theme_preset text,
  ADD COLUMN IF NOT EXISTS background_color text DEFAULT '#FFFFFF',
  ADD COLUMN IF NOT EXISTS gradient_color text,
  ADD COLUMN IF NOT EXISTS background_image_url text,
  ADD COLUMN IF NOT EXISTS text_color text DEFAULT '#000000',
  ADD COLUMN IF NOT EXISTS font_family text DEFAULT 'Google Sans',
  ADD COLUMN IF NOT EXISTS display_template text DEFAULT 'centered',
  ADD COLUMN IF NOT EXISTS facebook_pixel_id text,
  ADD COLUMN IF NOT EXISTS google_analytics_id text,
  ADD COLUMN IF NOT EXISTS show_cookie_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_adult_warning boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_verified_icon boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_share_button boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.bio_page_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bio_page_id uuid NOT NULL REFERENCES public.bio_pages(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bio_page_views_page_time ON public.bio_page_views (bio_page_id, viewed_at DESC);
GRANT SELECT ON public.bio_page_views TO authenticated;
GRANT ALL ON public.bio_page_views TO service_role;
ALTER TABLE public.bio_page_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owners can view their own bio page views" ON public.bio_page_views;
CREATE POLICY "Owners can view their own bio page views"
  ON public.bio_page_views FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.bio_pages b WHERE b.id = bio_page_id AND b.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.log_bio_page_view(_username text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM public.bio_pages
  WHERE username = lower(_username) AND (expires_at IS NULL OR expires_at > now()) LIMIT 1;
  IF v_id IS NULL THEN RETURN; END IF;
  INSERT INTO public.bio_page_views (bio_page_id) VALUES (v_id);
END; $$;
GRANT EXECUTE ON FUNCTION public.log_bio_page_view(text) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.get_bio_page(text);
CREATE FUNCTION public.get_bio_page(_username text)
RETURNS TABLE(
  display_name text, avatar_url text, bio_text text, username text,
  link_id uuid, link_title text, short_code text, original_url text, display_order integer,
  theme_preset text, background_color text, gradient_color text, background_image_url text,
  text_color text, font_family text, display_template text,
  facebook_pixel_id text, google_analytics_id text,
  show_cookie_consent boolean, show_adult_warning boolean,
  show_verified_icon boolean, show_share_button boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH bp AS (
    SELECT b.id, b.user_id, b.username, b.bio_text,
           COALESCE(NULLIF(b.display_name, ''), p.display_name) AS display_name,
           COALESCE(NULLIF(b.avatar_url, ''), p.avatar_url) AS avatar_url,
           b.theme_preset, b.background_color, b.gradient_color, b.background_image_url,
           b.text_color, b.font_family, b.display_template,
           b.facebook_pixel_id, b.google_analytics_id,
           b.show_cookie_consent, b.show_adult_warning, b.show_verified_icon, b.show_share_button
    FROM public.bio_pages b
    LEFT JOIN public.profiles p ON p.user_id = b.user_id
    WHERE b.username = lower(_username)
      AND (b.expires_at IS NULL OR b.expires_at > now())
    LIMIT 1
  )
  SELECT bp.display_name, bp.avatar_url, bp.bio_text, bp.username,
    l.id AS link_id, l.title AS link_title, l.short_code, l.original_url, bl.display_order,
    bp.theme_preset, bp.background_color, bp.gradient_color, bp.background_image_url,
    bp.text_color, bp.font_family, bp.display_template,
    bp.facebook_pixel_id, bp.google_analytics_id,
    bp.show_cookie_consent, bp.show_adult_warning, bp.show_verified_icon, bp.show_share_button
  FROM bp
  LEFT JOIN public.bio_links bl ON bl.bio_page_id = bp.id
  LEFT JOIN public.links l ON l.id = bl.link_id AND l.is_active = true
  ORDER BY bl.display_order NULLS LAST, l.created_at;
$$;
GRANT EXECUTE ON FUNCTION public.get_bio_page(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_bio_page_view_counts(_bio_page_ids uuid[])
RETURNS TABLE(bio_page_id uuid, total bigint, last_7d bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  SELECT v.bio_page_id,
    count(*)::bigint,
    count(*) FILTER (WHERE v.viewed_at > now() - interval '7 days')::bigint
  FROM public.bio_page_views v
  JOIN public.bio_pages b ON b.id = v.bio_page_id
  WHERE v.bio_page_id = ANY(_bio_page_ids) AND b.user_id = auth.uid()
  GROUP BY v.bio_page_id;
END; $$;
GRANT EXECUTE ON FUNCTION public.get_bio_page_view_counts(uuid[]) TO authenticated;
