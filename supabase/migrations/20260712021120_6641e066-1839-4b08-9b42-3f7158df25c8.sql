-- Allow anonymous visitors to read active, non-expired short links (for public redirect lookups)
GRANT SELECT ON public.links TO anon;

CREATE POLICY "Anyone can view active non-expired links"
ON public.links
FOR SELECT
TO anon, authenticated
USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

-- Atomic click counter (SECURITY DEFINER so anon can increment without broad UPDATE grant)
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

GRANT EXECUTE ON FUNCTION public.increment_link_click(text) TO anon, authenticated;