
ALTER TABLE public.links
  ADD COLUMN IF NOT EXISTS fb_pixel_id text,
  ADD COLUMN IF NOT EXISTS google_ads_id text;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'links_fb_pixel_id_format') THEN
    ALTER TABLE public.links ADD CONSTRAINT links_fb_pixel_id_format CHECK (fb_pixel_id IS NULL OR fb_pixel_id ~ '^[0-9]{6,20}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'links_google_ads_id_format') THEN
    ALTER TABLE public.links ADD CONSTRAINT links_google_ads_id_format CHECK (google_ads_id IS NULL OR google_ads_id ~ '^AW-[0-9A-Za-z_/-]{4,32}$');
  END IF;
END $$;

DROP FUNCTION IF EXISTS public.get_link_for_redirect(text);
CREATE FUNCTION public.get_link_for_redirect(p_short_code text)
 RETURNS TABLE(original_url text, is_active boolean, expires_at timestamp with time zone, has_password boolean, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text)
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
    CASE WHEN l.password_hash IS NULL THEN l.backup_url_2 ELSE NULL END AS backup_url_2,
    l.fb_pixel_id,
    l.google_ads_id
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$function$;

DROP FUNCTION IF EXISTS public.verify_link_password_with_backups(text, text);
CREATE FUNCTION public.verify_link_password_with_backups(_short_code text, _password text)
 RETURNS TABLE(original_url text, backup_url_1 text, backup_url_2 text, fb_pixel_id text, google_ads_id text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hash text;
  v_url  text;
  v_b1   text;
  v_b2   text;
  v_fb   text;
  v_ga   text;
BEGIN
  SELECT l.password_hash, l.original_url, l.backup_url_1, l.backup_url_2, l.fb_pixel_id, l.google_ads_id
    INTO v_hash, v_url, v_b1, v_b2, v_fb, v_ga
  FROM public.links l
  WHERE l.short_code = _short_code
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;

  IF v_hash IS NULL OR _password IS NULL THEN
    RETURN;
  END IF;

  IF extensions.crypt(_password, v_hash) = v_hash THEN
    original_url := v_url;
    backup_url_1 := v_b1;
    backup_url_2 := v_b2;
    fb_pixel_id := v_fb;
    google_ads_id := v_ga;
    RETURN NEXT;
  END IF;
  RETURN;
END;
$function$;
