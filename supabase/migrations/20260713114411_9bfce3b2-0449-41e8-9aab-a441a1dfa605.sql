
ALTER TABLE public.custom_domains
  ADD COLUMN IF NOT EXISTS custom_404_url text,
  ADD COLUMN IF NOT EXISTS favicon_url text;

DROP FUNCTION IF EXISTS public.get_domain_status_by_hostname(text);

CREATE OR REPLACE FUNCTION public.get_domain_status_by_hostname(_host text)
 RETURNS TABLE(id uuid, verification_status text, custom_404_url text, favicon_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT id, verification_status, custom_404_url, favicon_url
  FROM public.custom_domains
  WHERE lower(domain) = lower(_host)
  LIMIT 1;
$function$;
