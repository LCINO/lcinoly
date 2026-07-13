CREATE OR REPLACE FUNCTION public.get_vercel_credentials()
RETURNS TABLE(vercel_token text, vercel_project_id text, vercel_team_id text)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    NULLIF(trim(config->>'vercel_token'), ''),
    NULLIF(trim(config->>'vercel_project_id'), ''),
    NULLIF(trim(config->>'vercel_team_id'), '')
  FROM public.platform_integrations
  WHERE integration_name = 'vercel'
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_vercel_credentials() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_vercel_credentials() TO authenticated;