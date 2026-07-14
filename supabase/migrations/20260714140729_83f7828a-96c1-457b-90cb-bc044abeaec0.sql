
-- media_settings singleton
CREATE TABLE public.media_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  per_user_quota_bytes bigint NOT NULL DEFAULT 524288000, -- 500 MB
  max_file_size_bytes bigint NOT NULL DEFAULT 52428800,   -- 50 MB
  allowed_mime_types text[] NOT NULL DEFAULT ARRAY[
    'image/jpeg','image/png','image/webp','image/gif','image/svg+xml',
    'video/mp4','video/webm','video/quicktime',
    'application/pdf'
  ],
  block_adult_content boolean NOT NULL DEFAULT true,
  adult_keyword_blocklist text[] NOT NULL DEFAULT ARRAY['xxx','porn','nsfw','sex','nude','adult'],
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

GRANT SELECT ON public.media_settings TO anon, authenticated;
GRANT ALL ON public.media_settings TO service_role;

ALTER TABLE public.media_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "media_settings public read"
  ON public.media_settings FOR SELECT
  USING (true);

CREATE POLICY "media_settings admin update"
  ON public.media_settings FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "media_settings admin insert"
  ON public.media_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.media_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

-- media_files
CREATE TABLE public.media_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  path text NOT NULL UNIQUE,
  name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL,
  width int,
  height int,
  signed_url text,
  signed_url_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX media_files_user_id_created_at_idx ON public.media_files (user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_files TO authenticated;
GRANT ALL ON public.media_files TO service_role;

ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "media_files owner all"
  ON public.media_files FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER media_files_updated_at
  BEFORE UPDATE ON public.media_files
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Usage function
CREATE OR REPLACE FUNCTION public.get_media_usage(_user_id uuid DEFAULT NULL)
RETURNS TABLE(used_bytes bigint, file_count bigint, quota_bytes bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := COALESCE(_user_id, auth.uid());
  v_quota bigint;
BEGIN
  IF v_user IS NULL THEN
    RETURN;
  END IF;
  -- Only allow self-lookup unless admin
  IF v_user <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  SELECT per_user_quota_bytes INTO v_quota FROM public.media_settings WHERE id = true;
  RETURN QUERY
    SELECT COALESCE(SUM(size_bytes),0)::bigint, COUNT(*)::bigint, COALESCE(v_quota, 0)::bigint
    FROM public.media_files
    WHERE user_id = v_user;
END;
$$;

-- Admin top-users summary
CREATE OR REPLACE FUNCTION public.admin_media_top_users(_limit int DEFAULT 10)
RETURNS TABLE(user_id uuid, email text, used_bytes bigint, file_count bigint)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT m.user_id, u.email::text, SUM(m.size_bytes)::bigint, COUNT(*)::bigint
    FROM public.media_files m
    LEFT JOIN auth.users u ON u.id = m.user_id
    GROUP BY m.user_id, u.email
    ORDER BY SUM(m.size_bytes) DESC
    LIMIT _limit;
END;
$$;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.media_files;

-- Storage RLS policies for user-media bucket (bucket itself created via storage_create_bucket tool)
CREATE POLICY "user-media owner select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'user-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user-media owner insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'user-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user-media owner update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'user-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "user-media owner delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'user-media' AND (storage.foldername(name))[1] = auth.uid()::text);
