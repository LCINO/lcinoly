CREATE OR REPLACE FUNCTION public.log_click(
  _short_code text,
  _user_agent text DEFAULT NULL,
  _referrer text DEFAULT NULL,
  _ip_hash text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link_id uuid;
BEGIN
  SELECT id INTO v_link_id
  FROM public.links
  WHERE short_code = _short_code
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  LIMIT 1;

  IF v_link_id IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.links
  SET click_count = click_count + 1
  WHERE id = v_link_id;

  INSERT INTO public.clicks (link_id, user_agent, referrer, ip_hash)
  VALUES (v_link_id, _user_agent, NULLIF(_referrer, ''), _ip_hash);
END;
$$;

REVOKE ALL ON FUNCTION public.log_click(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_click(text, text, text, text) TO anon, authenticated;