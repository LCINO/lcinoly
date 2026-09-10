REVOKE EXECUTE ON FUNCTION public.save_ai_provider_config(text, text, text, text, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.get_ai_provider_configs() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.save_ai_provider_config(text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_ai_provider_configs() TO authenticated;