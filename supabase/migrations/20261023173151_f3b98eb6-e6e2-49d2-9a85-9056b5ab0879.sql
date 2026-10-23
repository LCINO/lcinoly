CREATE OR REPLACE FUNCTION public.remove_custom_domain(p_domain_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_renamed_codes text[] := '{}';
  v_renamed_usernames text[] := '{}';
  r record;
  v_candidate text;
  v_suffix text;
  v_found boolean;
  v_i int;
  v_j int;
  v_alphabet text := 'abcdefghijklmnopqrstuvwxyz0123456789';
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'unauthenticated');
  END IF;

  -- Only the domain owner may remove it.
  IF NOT EXISTS (
    SELECT 1 FROM public.custom_domains
    WHERE id = p_domain_id AND user_id = v_user
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'not_found');
  END IF;

  -- 1) Free up short codes. When the domain row is deleted, its links get
  --    domain_id = NULL (ON DELETE SET NULL) and would violate the unique
  --    links_domain_short_code_key index if their short code is already used
  --    on the default domain (domain_id IS NULL). Rename those first with a
  --    short random suffix (e.g. wise -> wise-x7k2).
  FOR r IN
    SELECT l.id, l.short_code
    FROM public.links l
    WHERE l.domain_id = p_domain_id
      AND EXISTS (
        SELECT 1 FROM public.links l2
        WHERE l2.domain_id IS NULL
          AND l2.short_code = l.short_code
      )
  LOOP
    v_found := false;
    FOR v_i IN 1..60 LOOP
      v_suffix := '';
      FOR v_j IN 1..4 LOOP
        v_suffix := v_suffix || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      END LOOP;
      v_candidate := r.short_code || '-' || v_suffix;
      -- The new code must not clash with any link on the default domain or
      -- any other link currently on this domain (they all become NULL).
      IF NOT EXISTS (
        SELECT 1 FROM public.links l3
        WHERE l3.short_code = v_candidate
          AND (l3.domain_id IS NULL OR l3.domain_id = p_domain_id)
          AND l3.id <> r.id
      ) THEN
        v_found := true;
        EXIT;
      END IF;
    END LOOP;
    IF NOT v_found THEN
      v_candidate := left(r.short_code, 40) || '-' || to_char(clock_timestamp(), 'YYMMDDHH24MISS');
    END IF;
    UPDATE public.links SET short_code = v_candidate WHERE id = r.id;
    v_renamed_codes := array_append(v_renamed_codes, r.short_code || ' -> ' || v_candidate);
  END LOOP;

  -- 2) Same treatment for bio page usernames (bio_pages_domain_username_key
  --    unique index) so their fallback to the default domain cannot collide.
  FOR r IN
    SELECT b.id, b.username
    FROM public.bio_pages b
    WHERE b.domain_id = p_domain_id
      AND EXISTS (
        SELECT 1 FROM public.bio_pages b2
        WHERE b2.domain_id IS NULL
          AND b2.username = b.username
      )
  LOOP
    v_found := false;
    FOR v_i IN 1..60 LOOP
      v_suffix := '';
      FOR v_j IN 1..4 LOOP
        v_suffix := v_suffix || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      END LOOP;
      v_candidate := r.username || '-' || v_suffix;
      IF NOT EXISTS (
        SELECT 1 FROM public.bio_pages b3
        WHERE b3.username = v_candidate
          AND (b3.domain_id IS NULL OR b3.domain_id = p_domain_id)
          AND b3.id <> r.id
      ) THEN
        v_found := true;
        EXIT;
      END IF;
    END LOOP;
    IF NOT v_found THEN
      v_candidate := left(r.username, 40) || '-' || to_char(clock_timestamp(), 'YYMMDDHH24MISS');
    END IF;
    UPDATE public.bio_pages SET username = v_candidate WHERE id = r.id;
    v_renamed_usernames := array_append(v_renamed_usernames, r.username || ' -> ' || v_candidate);
  END LOOP;

  -- 3) Delete the domain; its links and bio pages fall back to the default
  --    domain without unique-constraint conflicts.
  DELETE FROM public.custom_domains WHERE id = p_domain_id;

  RETURN jsonb_build_object(
    'ok', true,
    'renamed_short_codes', to_jsonb(v_renamed_codes),
    'renamed_usernames', to_jsonb(v_renamed_usernames)
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.remove_custom_domain(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_custom_domain(uuid) TO authenticated;