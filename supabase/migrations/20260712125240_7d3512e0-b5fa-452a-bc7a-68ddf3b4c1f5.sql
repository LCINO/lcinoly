
-- Anyone can read (bucket is private per workspace policy; SELECT policy lets us serve via public URL pattern)
DROP POLICY IF EXISTS "Public read bio-backgrounds" ON storage.objects;
CREATE POLICY "Public read bio-backgrounds"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'bio-backgrounds');

DROP POLICY IF EXISTS "Users can upload bio-backgrounds to own folder" ON storage.objects;
CREATE POLICY "Users can upload bio-backgrounds to own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'bio-backgrounds'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update own bio-backgrounds" ON storage.objects;
CREATE POLICY "Users can update own bio-backgrounds"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'bio-backgrounds' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own bio-backgrounds" ON storage.objects;
CREATE POLICY "Users can delete own bio-backgrounds"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'bio-backgrounds' AND (storage.foldername(name))[1] = auth.uid()::text);
