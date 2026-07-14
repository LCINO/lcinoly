-- Storage policies for og-images bucket (private, per-user folders)
CREATE POLICY "og-images: owners can read"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'og-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "og-images: owners can insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'og-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "og-images: owners can update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'og-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "og-images: owners can delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'og-images' AND (storage.foldername(name))[1] = auth.uid()::text);