
-- Subscribers table
CREATE TABLE public.bio_page_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bio_page_id UUID NOT NULL REFERENCES public.bio_pages(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bio_page_id, email)
);

CREATE INDEX idx_bio_page_subscribers_bio_page_id ON public.bio_page_subscribers(bio_page_id);

GRANT SELECT ON public.bio_page_subscribers TO authenticated;
GRANT ALL ON public.bio_page_subscribers TO service_role;

ALTER TABLE public.bio_page_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their bio page subscribers"
  ON public.bio_page_subscribers
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.bio_pages b
    WHERE b.id = bio_page_subscribers.bio_page_id AND b.user_id = auth.uid()
  ));

CREATE POLICY "Owners can delete their bio page subscribers"
  ON public.bio_page_subscribers
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.bio_pages b
    WHERE b.id = bio_page_subscribers.bio_page_id AND b.user_id = auth.uid()
  ));

-- Public subscribe RPC (anon-callable, SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.subscribe_bio_page(
  _username TEXT,
  _email TEXT,
  _ip_hash TEXT DEFAULT NULL
) RETURNS TEXT
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_bio_page_id UUID;
  v_email TEXT;
  v_count INT;
BEGIN
  v_email := lower(trim(coalesce(_email, '')));
  IF v_email = '' OR v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' OR length(v_email) > 254 THEN
    RETURN 'invalid_email';
  END IF;

  -- Rate limit by ip_hash: max 10 submissions / 5 min
  IF _ip_hash IS NOT NULL AND length(_ip_hash) > 0 THEN
    SELECT count(*) INTO v_count
    FROM public.rate_limit_logs
    WHERE ip_hash = _ip_hash
      AND action_type = 'bio_subscribe'
      AND blocked = false
      AND created_at > now() - interval '5 minutes';
    IF v_count >= 10 THEN
      INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
      VALUES (_ip_hash, 'bio_subscribe', true);
      RETURN 'rate_limited';
    END IF;
    INSERT INTO public.rate_limit_logs (ip_hash, action_type, blocked)
    VALUES (_ip_hash, 'bio_subscribe', false);
  END IF;

  SELECT id INTO v_bio_page_id
  FROM public.bio_pages
  WHERE username = lower(_username)
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF v_bio_page_id IS NULL THEN
    RETURN 'not_found';
  END IF;

  BEGIN
    INSERT INTO public.bio_page_subscribers (bio_page_id, email)
    VALUES (v_bio_page_id, v_email);
  EXCEPTION WHEN unique_violation THEN
    RETURN 'already_subscribed';
  END;

  RETURN 'ok';
END;
$$;

GRANT EXECUTE ON FUNCTION public.subscribe_bio_page(TEXT, TEXT, TEXT) TO anon, authenticated;
