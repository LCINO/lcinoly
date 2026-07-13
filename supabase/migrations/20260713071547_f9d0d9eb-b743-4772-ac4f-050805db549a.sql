
CREATE TABLE public.platform_integrations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_name text NOT NULL UNIQUE,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Grants: only service_role can access rows directly. No anon/authenticated grants
-- because all client access must go through SECURITY DEFINER RPCs below.
GRANT ALL ON public.platform_integrations TO service_role;

ALTER TABLE public.platform_integrations ENABLE ROW LEVEL SECURITY;

-- Deliberately NO policies: clients (anon/authenticated) cannot read/write directly.
-- Service role bypasses RLS. Admin writes flow through SECURITY DEFINER RPCs.

CREATE TRIGGER update_platform_integrations_updated_at
  BEFORE UPDATE ON public.platform_integrations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Upsert Vercel credentials. Admin-only. Returns only success boolean.
CREATE OR REPLACE FUNCTION public.save_vercel_integration(
  _token text,
  _project_id text,
  _team_id text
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
    WHERE integration_name = 'vercel';
  IF v_existing IS NULL THEN v_existing := '{}'::jsonb; END IF;

  v_new := v_existing;
  IF _token IS NOT NULL AND length(trim(_token)) > 0 THEN
    v_new := v_new || jsonb_build_object('vercel_token', _token);
  END IF;
  IF _project_id IS NOT NULL AND length(trim(_project_id)) > 0 THEN
    v_new := v_new || jsonb_build_object('vercel_project_id', _project_id);
  END IF;
  IF _team_id IS NOT NULL AND length(trim(_team_id)) > 0 THEN
    v_new := v_new || jsonb_build_object('vercel_team_id', _team_id);
  END IF;

  INSERT INTO public.platform_integrations (integration_name, config, updated_by)
  VALUES ('vercel', v_new, auth.uid())
  ON CONFLICT (integration_name) DO UPDATE
    SET config = v_new,
        updated_by = auth.uid(),
        updated_at = now();

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.save_vercel_integration(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_vercel_integration(text, text, text) TO authenticated;

-- Status check. Admin-only. Returns booleans indicating whether each field is set.
CREATE OR REPLACE FUNCTION public.get_vercel_integration_status()
RETURNS TABLE(has_token boolean, has_project_id boolean, has_team_id boolean, updated_at timestamptz)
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
    COALESCE(length(trim(config->>'vercel_token')) > 0, false),
    COALESCE(length(trim(config->>'vercel_project_id')) > 0, false),
    COALESCE(length(trim(config->>'vercel_team_id')) > 0, false),
    pi.updated_at
  FROM public.platform_integrations pi
  WHERE integration_name = 'vercel';
END;
$$;

REVOKE ALL ON FUNCTION public.get_vercel_integration_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_vercel_integration_status() TO authenticated;
