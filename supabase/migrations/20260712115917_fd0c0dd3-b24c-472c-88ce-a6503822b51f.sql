
-- Add username & bio_text to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text UNIQUE,
  ADD COLUMN IF NOT EXISTS bio_text text;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_format_ck
  CHECK (username IS NULL OR username ~ '^[a-z0-9-]{3,30}$');

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_bio_text_len_ck
  CHECK (bio_text IS NULL OR char_length(bio_text) <= 160);

-- Bio links table
CREATE TABLE public.bio_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  link_id uuid NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, link_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bio_links TO authenticated;
GRANT ALL ON public.bio_links TO service_role;

ALTER TABLE public.bio_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own bio_links select" ON public.bio_links
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users manage own bio_links insert" ON public.bio_links
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own bio_links update" ON public.bio_links
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own bio_links delete" ON public.bio_links
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX bio_links_user_order_idx ON public.bio_links(user_id, display_order);

-- Public bio page fetcher: profile + curated links (no email or other sensitive data)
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH prof AS (
    SELECT p.user_id, p.display_name, p.avatar_url, p.bio_text, p.username
    FROM public.profiles p
    WHERE p.username = lower(_username)
    LIMIT 1
  )
  SELECT
    prof.display_name,
    prof.avatar_url,
    prof.bio_text,
    prof.username,
    l.id AS link_id,
    l.title AS link_title,
    l.short_code,
    l.original_url,
    bl.display_order
  FROM prof
  LEFT JOIN public.bio_links bl ON bl.user_id = prof.user_id
  LEFT JOIN public.links l ON l.id = bl.link_id AND l.is_active = true
  ORDER BY bl.display_order NULLS LAST, l.created_at;
$$;

GRANT EXECUTE ON FUNCTION public.get_bio_page(text) TO anon, authenticated;

-- Username availability check (case-insensitive), avoids exposing profiles.
CREATE OR REPLACE FUNCTION public.is_username_available(_username text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE username = lower(_username)
      AND user_id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO authenticated;
