CREATE TABLE public.ai_analytics_summaries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date_range_days integer NOT NULL,
  summary text NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date_range_days)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_analytics_summaries TO authenticated;
GRANT ALL ON public.ai_analytics_summaries TO service_role;

ALTER TABLE public.ai_analytics_summaries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own analytics summaries"
ON public.ai_analytics_summaries FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);