
-- Timestamp helper
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- LINKS
CREATE TABLE public.links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  original_url TEXT NOT NULL,
  short_code TEXT NOT NULL UNIQUE,
  custom_alias BOOLEAN NOT NULL DEFAULT false,
  title TEXT,
  favicon_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  click_count INTEGER NOT NULL DEFAULT 0,
  is_safe BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_links_short_code ON public.links(short_code);
CREATE INDEX idx_links_user_id ON public.links(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.links TO authenticated;
GRANT ALL ON public.links TO service_role;

ALTER TABLE public.links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own links" ON public.links
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own links" ON public.links
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own links" ON public.links
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own links" ON public.links
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER update_links_updated_at
  BEFORE UPDATE ON public.links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- CLICKS
CREATE TABLE public.clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id UUID NOT NULL REFERENCES public.links(id) ON DELETE CASCADE,
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT,
  user_agent TEXT,
  referrer TEXT
);
CREATE INDEX idx_clicks_link_id ON public.clicks(link_id);

GRANT SELECT, INSERT ON public.clicks TO authenticated;
GRANT ALL ON public.clicks TO service_role;

ALTER TABLE public.clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view clicks for their own links" ON public.clicks
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.links l WHERE l.id = clicks.link_id AND l.user_id = auth.uid())
  );

-- RATE LIMIT LOGS
CREATE TABLE public.rate_limit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ip_hash TEXT,
  action_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_rate_limit_logs_user_id ON public.rate_limit_logs(user_id);
CREATE INDEX idx_rate_limit_logs_created_at ON public.rate_limit_logs(created_at);

GRANT SELECT ON public.rate_limit_logs TO authenticated;
GRANT ALL ON public.rate_limit_logs TO service_role;

ALTER TABLE public.rate_limit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own rate limit logs" ON public.rate_limit_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
