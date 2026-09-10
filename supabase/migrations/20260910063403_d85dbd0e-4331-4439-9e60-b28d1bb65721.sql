CREATE TABLE public.ai_provider_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL UNIQUE,
  provider text NOT NULL DEFAULT 'lovable_gateway',
  base_url text,
  model text,
  api_key text,
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.ai_provider_configs TO service_role;

ALTER TABLE public.ai_provider_configs ENABLE ROW LEVEL SECURITY;
-- Intentionally NO policies: write-only from the app's perspective, mirroring
-- public.platform_integrations. Reads happen only via service-role edge functions;
-- writes happen only via the admin-gated save_ai_provider_config RPC.

CREATE TRIGGER ai_provider_configs_updated_at
BEFORE UPDATE ON public.ai_provider_configs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.save_ai_provider_config(
  _feature_key text,
  _provider text,
  _base_url text DEFAULT NULL,
  _model text DEFAULT NULL,
  _api_key text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_key text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  IF _feature_key IS NULL OR _feature_key NOT IN (
    'link_metadata_suggestion','social_preview_suggestion','bio_description_suggestion',
    'bio_avatar_generation','bio_theme_generation','analytics_summary'
  ) THEN
    RAISE EXCEPTION 'unknown feature key' USING ERRCODE = '22023';
  END IF;

  IF _provider IS NULL OR _provider NOT IN ('lovable_gateway','custom') THEN
    RAISE EXCEPTION 'invalid provider' USING ERRCODE = '22023';
  END IF;

  SELECT api_key INTO v_existing_key
  FROM public.ai_provider_configs WHERE feature_key = _feature_key;

  INSERT INTO public.ai_provider_configs (feature_key, provider, base_url, model, api_key, updated_by)
  VALUES (
    _feature_key,
    _provider,
    NULLIF(trim(COALESCE(_base_url, '')), ''),
    NULLIF(trim(COALESCE(_model, '')), ''),
    COALESCE(NULLIF(trim(COALESCE(_api_key, '')), ''), v_existing_key),
    auth.uid()
  )
  ON CONFLICT (feature_key) DO UPDATE SET
    provider = EXCLUDED.provider,
    base_url = EXCLUDED.base_url,
    model = EXCLUDED.model,
    api_key = COALESCE(EXCLUDED.api_key, public.ai_provider_configs.api_key),
    updated_by = auth.uid(),
    updated_at = now();

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_ai_provider_configs()
RETURNS TABLE(feature_key text, provider text, base_url text, model text, has_api_key boolean, updated_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.feature_key, c.provider, c.base_url, c.model,
         COALESCE(length(trim(COALESCE(c.api_key, ''))) > 0, false),
         c.updated_at
  FROM public.ai_provider_configs c
  ORDER BY c.feature_key;
END;
$$;