CREATE OR REPLACE FUNCTION public.get_domain_status_by_hostname(_host text)
RETURNS TABLE(id uuid, verification_status text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, verification_status FROM public.custom_domains
  WHERE lower(domain) = lower(_host)
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_domain_status_by_hostname(text) TO anon, authenticated, service_role;