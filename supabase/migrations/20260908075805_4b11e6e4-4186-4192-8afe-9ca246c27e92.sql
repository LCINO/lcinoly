ALTER TABLE public.links ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.links ADD COLUMN IF NOT EXISTS anon_session_id text;
CREATE INDEX IF NOT EXISTS links_anon_session_idx ON public.links (anon_session_id) WHERE anon_session_id IS NOT NULL;

INSERT INTO public.rate_limit_settings (key, max_actions, window_seconds)
VALUES ('create_link_anon', 5, 3600)
ON CONFLICT (key) DO NOTHING;

-- Public routine: create an unclaimed anonymous short link.
CREATE OR REPLACE FUNCTION public.create_anonymous_link(
  _url text,
  _anon_session_id text,
  _ip_hash text DEFAULT NULL,
  _max_actions int DEFAULT 5,
  _window_seconds int DEFAULT 3600,
  _favicon_url text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
  v_code text;
  v_alphabet text := 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_i int;
  v_try int;
  v_available boolean;
BEGIN
  IF _url IS NULL OR _url !~* '^https?://.+' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'invalid_url');
  END IF;
  IF _anon_session_id IS NULL OR length(_anon_session_id) < 8 OR length(_anon_session_id) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'invalid_session');
  END IF;

  IF _ip_hash IS NOT NULL AND length(_ip_hash) > 0 THEN
    SELECT count(*) INTO v_count
    FROM public.rate_limit_logs
    WHERE ip_hash = _ip_hash
      AND action_type = 'create_link_anon'
      AND blocked = false
      AND created_at > now() - make_interval(secs => _window_seconds);

    IF v_count >= _max_actions THEN
      INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
      VALUES (_ip_hash, 'create_link_anon', true);
      RETURN jsonb_build_object('ok', false, 'error_code', 'rate_limited');
    END IF;

    INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
    VALUES (_ip_hash, 'create_link_anon', false);
  END IF;

  FOR v_try IN 1..6 LOOP
    v_code := '';
    FOR v_i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    END LOOP;
    SELECT public.is_short_code_available(v_code, NULL, NULL) INTO v_available;
    EXIT WHEN v_available;
    v_code := NULL;
  END LOOP;

  IF v_code IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'code_unavailable');
  END IF;

  INSERT INTO public.links (user_id, anon_session_id, original_url, short_code, custom_alias, is_active, is_safe, click_count, favicon_url)
  VALUES (NULL, _anon_session_id, _url, v_code, false, true, true, 0, _favicon_url);

  RETURN jsonb_build_object('ok', true, 'short_code', v_code);
END;
$$;

REVOKE ALL ON FUNCTION public.create_anonymous_link(text, text, text, int, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_anonymous_link(text, text, text, int, int, text) TO anon, authenticated;

-- Claim previously-created anonymous links for the signed-in user.
CREATE OR REPLACE FUNCTION public.claim_anonymous_links(_anon_session_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated int := 0;
BEGIN
  IF auth.uid() IS NULL OR _anon_session_id IS NULL OR length(_anon_session_id) < 8 THEN
    RETURN 0;
  END IF;

  UPDATE public.links
  SET user_id = auth.uid(), anon_session_id = NULL, updated_at = now()
  WHERE user_id IS NULL
    AND anon_session_id = _anon_session_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_anonymous_links(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_anonymous_links(text) TO authenticated;

-- Cleanup of unclaimed anonymous links after 7 days.
CREATE OR REPLACE FUNCTION public.cleanup_unclaimed_anonymous_links()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted int := 0;
BEGIN
  DELETE FROM public.links
  WHERE user_id IS NULL
    AND anon_session_id IS NOT NULL
    AND created_at < now() - interval '7 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_unclaimed_anonymous_links() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_unclaimed_anonymous_links() TO service_role;

SELECT cron.schedule(
  'cleanup-unclaimed-anon-links-daily',
  '35 3 * * *',
  $$SELECT public.cleanup_unclaimed_anonymous_links();$$
);

-- Pro waitlist
CREATE TABLE IF NOT EXISTS public.pro_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS pro_waitlist_email_key ON public.pro_waitlist (lower(email));

GRANT INSERT ON public.pro_waitlist TO anon;
GRANT INSERT, SELECT ON public.pro_waitlist TO authenticated;
GRANT ALL ON public.pro_waitlist TO service_role;

ALTER TABLE public.pro_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can join the Pro waitlist"
  ON public.pro_waitlist FOR INSERT TO anon, authenticated
  WITH CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' AND length(email) <= 320);

CREATE POLICY "Admins can read the Pro waitlist"
  ON public.pro_waitlist FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));