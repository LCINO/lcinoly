
-- Bio page blocks: flexible content system for bio pages.
CREATE TABLE public.bio_page_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bio_page_id uuid NOT NULL REFERENCES public.bio_pages(id) ON DELETE CASCADE,
  block_type text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bio_page_blocks_page_order_idx ON public.bio_page_blocks(bio_page_id, display_order);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bio_page_blocks TO authenticated;
GRANT ALL ON public.bio_page_blocks TO service_role;

ALTER TABLE public.bio_page_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage own bio page blocks" ON public.bio_page_blocks
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.bio_pages b WHERE b.id = bio_page_id AND b.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.bio_pages b WHERE b.id = bio_page_id AND b.user_id = auth.uid()));

CREATE TRIGGER update_bio_page_blocks_updated_at
  BEFORE UPDATE ON public.bio_page_blocks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Public accessor: returns ordered blocks for a published bio page,
-- with joined link info for link_button blocks.
CREATE OR REPLACE FUNCTION public.get_bio_page_blocks(_username text)
RETURNS TABLE(
  id uuid,
  block_type text,
  config jsonb,
  display_order integer,
  link_short_code text,
  link_original_url text,
  link_title text
) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH bp AS (
    SELECT b.id FROM public.bio_pages b
    WHERE b.username = lower(_username)
      AND (b.expires_at IS NULL OR b.expires_at > now())
    LIMIT 1
  )
  SELECT bpb.id, bpb.block_type, bpb.config, bpb.display_order,
    l.short_code, l.original_url, l.title
  FROM public.bio_page_blocks bpb
  JOIN bp ON bp.id = bpb.bio_page_id
  LEFT JOIN public.links l
    ON l.id = NULLIF(bpb.config->>'link_id','')::uuid
    AND l.is_active = true
    AND (l.expires_at IS NULL OR l.expires_at > now())
  ORDER BY bpb.display_order, bpb.created_at;
$$;

-- Data migration: for each existing bio_links row, create a corresponding
-- link_button block. Idempotent — skips rows already migrated.
INSERT INTO public.bio_page_blocks (bio_page_id, block_type, config, display_order)
SELECT bl.bio_page_id, 'link_button',
       jsonb_build_object('link_id', bl.link_id::text),
       COALESCE(bl.display_order, 0)
FROM public.bio_links bl
WHERE NOT EXISTS (
  SELECT 1 FROM public.bio_page_blocks existing
  WHERE existing.bio_page_id = bl.bio_page_id
    AND existing.block_type = 'link_button'
    AND (existing.config->>'link_id')::uuid = bl.link_id
);
