
CREATE OR REPLACE FUNCTION public.verify_link_password_with_backups(_short_code text, _password text)
 RETURNS TABLE(original_url text, backup_url_1 text, backup_url_2 text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_hash text;
  v_url  text;
  v_b1   text;
  v_b2   text;
BEGIN
  SELECT l.password_hash, l.original_url, l.backup_url_1, l.backup_url_2
    INTO v_hash, v_url, v_b1, v_b2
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
    RETURN NEXT;
  END IF;
  RETURN;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.verify_link_password_with_backups(text, text) TO anon, authenticated;
