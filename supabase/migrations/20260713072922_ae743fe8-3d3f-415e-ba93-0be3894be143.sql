-- Grant Data API access on existing app_settings (missing) and allow anon read.
GRANT SELECT ON public.app_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

-- Add anon-readable SELECT policy (existing SELECT is authenticated-only).
DROP POLICY IF EXISTS "Anyone can read app_settings" ON public.app_settings;
CREATE POLICY "Anyone can read app_settings"
  ON public.app_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Seed the default short domain value (idempotent).
INSERT INTO public.app_settings (key, value_text)
VALUES ('default_short_domain', 'lcinoly.lovable.app')
ON CONFLICT (key) DO NOTHING;