ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS og_title text,
  ADD COLUMN IF NOT EXISTS og_description text,
  ADD COLUMN IF NOT EXISTS og_image_url text,
  ADD COLUMN IF NOT EXISTS og_platform_overrides jsonb;

-- SECURITY DEFINER helper for social crawlers. Returns OG metadata and the
-- destination URL (only when the link is public — no password) but never
-- increments click_count.
CREATE OR REPLACE FUNCTION public.get_link_og(_short_code text, _domain_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(
   og_title text,
   og_description text,
   og_image_url text,
   og_platform_overrides jsonb,
   destination text,
   has_password boolean
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    l.og_title,
    l.og_description,
    l.og_image_url,
    l.og_platform_overrides,
    CASE WHEN l.password_hash IS NULL THEN l.original_url ELSE NULL END,
    (l.password_hash IS NOT NULL)
  FROM public.links l
  WHERE l.short_code = _short_code
    AND l.domain_id IS NOT DISTINCT FROM _domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;

GRANT EXECUTE ON FUNCTION public.get_link_og(text, uuid) TO anon, authenticated;