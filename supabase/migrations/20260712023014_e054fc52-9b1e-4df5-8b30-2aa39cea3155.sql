
DROP POLICY IF EXISTS "Anyone can view active non-expired links" ON public.links;

CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text)
RETURNS TABLE(original_url text, is_active boolean, expires_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT l.original_url, l.is_active, l.expires_at
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_link_for_redirect(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_link_for_redirect(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.increment_link_click(_short_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.links
  SET click_count = click_count + 1
  WHERE short_code = _short_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now());
END;
$$;

REVOKE ALL ON FUNCTION public.increment_link_click(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_link_click(text) TO anon, authenticated;
