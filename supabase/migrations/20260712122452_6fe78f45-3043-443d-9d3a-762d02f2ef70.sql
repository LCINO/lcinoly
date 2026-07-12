
-- 1. bio_folders
CREATE TABLE public.bio_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bio_folders TO authenticated;
GRANT ALL ON public.bio_folders TO service_role;
ALTER TABLE public.bio_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own bio_folders" ON public.bio_folders
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 2. bio_pages
CREATE TABLE public.bio_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9-]{3,30}$'),
  bio_text text,
  folder_id uuid REFERENCES public.bio_folders(id) ON DELETE SET NULL,
  display_name text,
  avatar_url text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bio_pages TO authenticated;
GRANT ALL ON public.bio_pages TO service_role;
ALTER TABLE public.bio_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own bio_pages" ON public.bio_pages
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER bio_pages_set_updated_at BEFORE UPDATE ON public.bio_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Migrate existing usernames/bio_text into bio_pages
INSERT INTO public.bio_pages (user_id, username, bio_text)
SELECT user_id, lower(username), bio_text
FROM public.profiles
WHERE username IS NOT NULL AND username ~ '^[a-z0-9-]{3,30}$';

-- 4. bio_links -> bio_page_id
ALTER TABLE public.bio_links ADD COLUMN bio_page_id uuid REFERENCES public.bio_pages(id) ON DELETE CASCADE;

UPDATE public.bio_links bl
SET bio_page_id = bp.id
FROM public.bio_pages bp
WHERE bp.user_id = bl.user_id;

DELETE FROM public.bio_links WHERE bio_page_id IS NULL;

DROP POLICY IF EXISTS "Users manage own bio_links delete" ON public.bio_links;
DROP POLICY IF EXISTS "Users manage own bio_links insert" ON public.bio_links;
DROP POLICY IF EXISTS "Users manage own bio_links select" ON public.bio_links;
DROP POLICY IF EXISTS "Users manage own bio_links update" ON public.bio_links;

ALTER TABLE public.bio_links DROP CONSTRAINT IF EXISTS bio_links_user_id_link_id_key;
ALTER TABLE public.bio_links DROP COLUMN user_id;
ALTER TABLE public.bio_links ALTER COLUMN bio_page_id SET NOT NULL;
ALTER TABLE public.bio_links ADD CONSTRAINT bio_links_page_link_unique UNIQUE (bio_page_id, link_id);

CREATE POLICY "Users manage own bio_links" ON public.bio_links
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.bio_pages bp WHERE bp.id = bio_links.bio_page_id AND bp.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.bio_pages bp WHERE bp.id = bio_links.bio_page_id AND bp.user_id = auth.uid()));

-- 5. Drop old function signatures and old profile columns
DROP FUNCTION IF EXISTS public.get_bio_page(text);
DROP FUNCTION IF EXISTS public.is_username_available(text);
ALTER TABLE public.profiles DROP COLUMN IF EXISTS username;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS bio_text;

-- 6. app_settings key/value
CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value_int integer,
  value_text text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read app_settings" ON public.app_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert app_settings" ON public.app_settings
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update app_settings" ON public.app_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.app_settings (key, value_int) VALUES ('max_bio_pages_per_user', 1);

-- 7. is_username_available (new signature)
CREATE OR REPLACE FUNCTION public.is_username_available(_username text, _exclude_bio_page_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_username)
      AND (_exclude_bio_page_id IS NULL OR id <> _exclude_bio_page_id)
  );
$$;

-- 8. get_bio_page (public, anonymous-safe)
CREATE OR REPLACE FUNCTION public.get_bio_page(_username text)
RETURNS TABLE(
  display_name text,
  avatar_url text,
  bio_text text,
  username text,
  link_id uuid,
  link_title text,
  short_code text,
  original_url text,
  display_order integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH bp AS (
    SELECT b.id, b.user_id, b.username, b.bio_text,
           COALESCE(NULLIF(b.display_name, ''), p.display_name) AS display_name,
           COALESCE(NULLIF(b.avatar_url, ''), p.avatar_url) AS avatar_url
    FROM public.bio_pages b
    LEFT JOIN public.profiles p ON p.user_id = b.user_id
    WHERE b.username = lower(_username)
      AND (b.expires_at IS NULL OR b.expires_at > now())
    LIMIT 1
  )
  SELECT bp.display_name, bp.avatar_url, bp.bio_text, bp.username,
    l.id AS link_id, l.title AS link_title, l.short_code, l.original_url,
    bl.display_order
  FROM bp
  LEFT JOIN public.bio_links bl ON bl.bio_page_id = bp.id
  LEFT JOIN public.links l ON l.id = bl.link_id AND l.is_active = true
  ORDER BY bl.display_order NULLS LAST, l.created_at;
$$;
