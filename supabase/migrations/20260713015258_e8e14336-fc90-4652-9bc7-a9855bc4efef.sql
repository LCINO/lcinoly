
-- 1) custom_domains table
CREATE TABLE public.custom_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  domain text NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX custom_domains_domain_key ON public.custom_domains (lower(domain));
CREATE UNIQUE INDEX custom_domains_one_primary_per_user ON public.custom_domains (user_id) WHERE is_primary;
CREATE INDEX custom_domains_user_id_idx ON public.custom_domains (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_domains TO authenticated;
GRANT ALL ON public.custom_domains TO service_role;

ALTER TABLE public.custom_domains ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage their own domains"
  ON public.custom_domains FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Auto-unset previous primary when a new primary is set for the same user
CREATE OR REPLACE FUNCTION public.custom_domains_enforce_single_primary()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_primary THEN
    UPDATE public.custom_domains
      SET is_primary = false
      WHERE user_id = NEW.user_id
        AND id <> NEW.id
        AND is_primary = true;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER custom_domains_single_primary
  BEFORE INSERT OR UPDATE OF is_primary ON public.custom_domains
  FOR EACH ROW
  WHEN (NEW.is_primary = true)
  EXECUTE FUNCTION public.custom_domains_enforce_single_primary();

-- 2) links: per-domain short_code uniqueness
ALTER TABLE public.links
  ADD COLUMN domain_id uuid REFERENCES public.custom_domains(id) ON DELETE SET NULL;

ALTER TABLE public.links DROP CONSTRAINT IF EXISTS links_short_code_key;

-- Sentinel-coalesced unique index so NULL domain_id (default lovable.app) is
-- treated as a single scope where short_code must still be unique.
CREATE UNIQUE INDEX links_domain_short_code_key
  ON public.links (COALESCE(domain_id, '00000000-0000-0000-0000-000000000000'::uuid), short_code);

-- 3) bio_pages: per-domain username uniqueness
ALTER TABLE public.bio_pages
  ADD COLUMN domain_id uuid REFERENCES public.custom_domains(id) ON DELETE SET NULL;

ALTER TABLE public.bio_pages DROP CONSTRAINT IF EXISTS bio_pages_username_key;

CREATE UNIQUE INDEX bio_pages_domain_username_key
  ON public.bio_pages (COALESCE(domain_id, '00000000-0000-0000-0000-000000000000'::uuid), username);
