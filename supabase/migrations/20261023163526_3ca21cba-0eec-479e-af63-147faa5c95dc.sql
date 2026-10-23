-- Replace the Vercel integration with Cloudflare for SaaS (Custom Hostnames).

CREATE OR REPLACE FUNCTION public.save_cloudflare_integration(
  _token text,
  _account_id text,
  _zone_id text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing jsonb;
  v_new jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT config INTO v_existing FROM public.platform_integrations
    WHERE integration_name = 'cloudflare';
  IF v_existing IS NULL THEN v_existing := '{}'::jsonb; END IF;

  v_new := v_existing;
  IF _token IS NOT NULL AND length(trim(_token)) > 0 THEN
    v_new := v_new || jsonb_build_object('cloudflare_api_token', _token);
  END IF;
  IF _account_id IS NOT NULL AND length(trim(_account_id)) > 0 THEN
    v_new := v_new || jsonb_build_object('cloudflare_account_id', _account_id);
  END IF;
  IF _zone_id IS NOT NULL AND length(trim(_zone_id)) > 0 THEN
    v_new := v_new || jsonb_build_object('cloudflare_zone_id', _zone_id);
  END IF;

  INSERT INTO public.platform_integrations (integration_name, config, updated_by)
  VALUES ('cloudflare', v_new, auth.uid())
  ON CONFLICT (integration_name) DO UPDATE
    SET config = v_new,
        updated_by = auth.uid(),
        updated_at = now();

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.save_cloudflare_integration(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_cloudflare_integration(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_cloudflare_integration_status()
RETURNS TABLE(has_token boolean, has_account_id boolean, has_zone_id boolean, updated_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(length(trim(config->>'cloudflare_api_token')) > 0, false),
    COALESCE(length(trim(config->>'cloudflare_account_id')) > 0, false),
    COALESCE(length(trim(config->>'cloudflare_zone_id')) > 0, false),
    pi.updated_at
  FROM public.platform_integrations pi
  WHERE integration_name = 'cloudflare';
END;
$$;

REVOKE ALL ON FUNCTION public.get_cloudflare_integration_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_cloudflare_integration_status() TO authenticated;

-- Server-side credential reader for the domain management server functions.
CREATE OR REPLACE FUNCTION public.get_cloudflare_credentials()
RETURNS TABLE(cloudflare_api_token text, cloudflare_account_id text, cloudflare_zone_id text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    NULLIF(trim(config->>'cloudflare_api_token'), ''),
    NULLIF(trim(config->>'cloudflare_account_id'), ''),
    NULLIF(trim(config->>'cloudflare_zone_id'), '')
  FROM public.platform_integrations
  WHERE integration_name = 'cloudflare'
  ORDER BY updated_at DESC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_cloudflare_credentials() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_cloudflare_credentials() TO authenticated;

-- Remove the Vercel integration entirely.
DROP FUNCTION IF EXISTS public.save_vercel_integration(text, text, text);
DROP FUNCTION IF EXISTS public.get_vercel_integration_status();
DROP FUNCTION IF EXISTS public.get_vercel_credentials();
DELETE FROM public.platform_integrations WHERE integration_name = 'vercel';
