-- 1. Role enum + user_roles table
CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 2. has_role SECURITY DEFINER helper (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, anon;

-- 3. Policies on user_roles (admins manage, users read their own)
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert roles"
  ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete roles"
  ON public.user_roles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 4. rate_limit_settings table
CREATE TABLE public.rate_limit_settings (
  key text PRIMARY KEY,
  max_actions int NOT NULL CHECK (max_actions > 0),
  window_seconds int NOT NULL CHECK (window_seconds > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT ON public.rate_limit_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.rate_limit_settings TO authenticated;
GRANT ALL ON public.rate_limit_settings TO service_role;

ALTER TABLE public.rate_limit_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read rate limit settings"
  ON public.rate_limit_settings FOR SELECT TO anon, authenticated
  USING (true);

CREATE POLICY "Admins can update rate limit settings"
  ON public.rate_limit_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert rate limit settings"
  ON public.rate_limit_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- updated_at trigger
CREATE TRIGGER rate_limit_settings_set_updated_at
  BEFORE UPDATE ON public.rate_limit_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Seed defaults
INSERT INTO public.rate_limit_settings (key, max_actions, window_seconds) VALUES
  ('create_link', 20, 3600),
  ('redirect', 60, 60);
