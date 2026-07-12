
ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS backup_url_1 text,
  ADD COLUMN IF NOT EXISTS backup_url_2 text;

DROP FUNCTION IF EXISTS public.get_link_for_redirect(text);

CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text)
 RETURNS TABLE(original_url text, is_active boolean, expires_at timestamp with time zone, has_password boolean, backup_url_1 text, backup_url_2 text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    CASE WHEN l.password_hash IS NULL THEN l.original_url ELSE NULL END AS original_url,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL) AS has_password,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_1 ELSE NULL END AS backup_url_1,
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_2 ELSE NULL END AS backup_url_2
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;
