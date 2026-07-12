
-- Update is_username_available to also reject codes already in use as short_code
CREATE OR REPLACE FUNCTION public.is_username_available(_username text, _exclude_bio_page_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_username)
      AND (_exclude_bio_page_id IS NULL OR id <> _exclude_bio_page_id)
  ) AND NOT EXISTS (
    SELECT 1 FROM public.links
    WHERE lower(short_code) = lower(_username)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_username_available(text, uuid) TO anon, authenticated;

-- New: is_short_code_available checks both links and bio_pages
CREATE OR REPLACE FUNCTION public.is_short_code_available(_code text, _exclude_link_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.links
    WHERE short_code = _code
      AND (_exclude_link_id IS NULL OR id <> _exclude_link_id)
  ) AND NOT EXISTS (
    SELECT 1 FROM public.bio_pages
    WHERE username = lower(_code)
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_short_code_available(text, uuid) TO anon, authenticated;
