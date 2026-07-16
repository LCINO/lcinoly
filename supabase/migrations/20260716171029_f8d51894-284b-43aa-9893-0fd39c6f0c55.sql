
CREATE TABLE public.link_redirect_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id uuid NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  target_country text,
  target_os text,
  target_browser text,
  redirect_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX link_redirect_rules_link_id_idx ON public.link_redirect_rules(link_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.link_redirect_rules TO authenticated;
GRANT ALL ON public.link_redirect_rules TO service_role;

ALTER TABLE public.link_redirect_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage rules for their links"
  ON public.link_redirect_rules
  FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.links l WHERE l.id = link_redirect_rules.link_id AND l.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.links l WHERE l.id = link_redirect_rules.link_id AND l.user_id = auth.uid()));

ALTER TABLE public.links ADD COLUMN IF NOT EXISTS has_redirect_rules boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.sync_link_has_redirect_rules()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_link_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_link_id := OLD.link_id;
  ELSE v_link_id := NEW.link_id; END IF;
  UPDATE public.links SET has_redirect_rules = EXISTS (
    SELECT 1 FROM public.link_redirect_rules WHERE link_id = v_link_id
  ) WHERE id = v_link_id;
  RETURN COALESCE(NEW, OLD);
END $$;

CREATE TRIGGER trg_link_rules_sync
AFTER INSERT OR DELETE OR UPDATE ON public.link_redirect_rules
FOR EACH ROW EXECUTE FUNCTION public.sync_link_has_redirect_rules();

DROP FUNCTION IF EXISTS public.get_link_for_redirect(text, uuid);

CREATE FUNCTION public.get_link_for_redirect(p_short_code text, p_domain_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(
  original_url text, is_active boolean, expires_at timestamp with time zone,
  has_password boolean, backup_url_1 text, backup_url_2 text,
  fb_pixel_id text, google_ads_id text, ga_measurement_id text, track_conversions boolean,
  utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
  not_yet_active boolean, link_id uuid, has_redirect_rules boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.original_url ELSE NULL END,
    l.is_active,
    l.expires_at,
    (l.password_hash IS NOT NULL),
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_1 ELSE NULL END,
    CASE WHEN l.password_hash IS NULL AND (l.starts_at IS NULL OR l.starts_at <= now()) THEN l.backup_url_2 ELSE NULL END,
    l.fb_pixel_id, l.google_ads_id, l.ga_measurement_id, l.track_conversions,
    l.utm_source, l.utm_medium, l.utm_campaign, l.utm_term, l.utm_content,
    (l.starts_at IS NOT NULL AND l.starts_at > now()),
    l.id,
    COALESCE(l.has_redirect_rules, false)
  FROM public.links l
  WHERE l.short_code = p_short_code
    AND l.domain_id IS NOT DISTINCT FROM p_domain_id
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.resolve_link_redirect_rule(
  _link_id uuid, _country text, _os text, _browser text
)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT redirect_url FROM public.link_redirect_rules
  WHERE link_id = _link_id
    AND (target_country IS NULL OR target_country = _country)
    AND (target_os IS NULL OR target_os = _os)
    AND (target_browser IS NULL OR target_browser = _browser)
  ORDER BY
    (
      (CASE WHEN target_country IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN target_os IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN target_browser IS NOT NULL THEN 1 ELSE 0 END)
    ) DESC,
    created_at ASC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_link_redirect_rule(uuid, text, text, text) TO anon, authenticated, service_role;
