
DROP FUNCTION IF EXISTS public.get_link_for_redirect(text);

ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS password_hash text;

CREATE INDEX IF NOT EXISTS links_tags_gin_idx ON public.links USING gin (tags);

CREATE OR REPLACE FUNCTION public.get_link_for_redirect(p_short_code text)
 RETURNS TABLE(original_url text, is_active boolean, expires_at timestamp with time zone, has_password boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    CASE WHEN l.password_hash IS NULL THEN l.original_url ELSE NULL END AS original_url,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL) AS has_password
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION public.hash_link_password(_password text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF _password IS NULL OR length(_password) < 4 THEN
    RAISE EXCEPTION 'password must be at least 4 characters' USING ERRCODE = '22023';
  END IF;
  RETURN extensions.crypt(_password, extensions.gen_salt('bf', 10));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.hash_link_password(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.verify_link_password(_short_code text, _password text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hash text;
  v_url  text;
BEGIN
  SELECT password_hash, original_url INTO v_hash, v_url
  FROM public.links
  WHERE short_code = _short_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF v_hash IS NULL OR _password IS NULL THEN
    RETURN NULL;
  END IF;

  IF extensions.crypt(_password, v_hash) = v_hash THEN
    RETURN v_url;
  END IF;

  RETURN NULL;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.verify_link_password(text, text) TO anon, authenticated;
