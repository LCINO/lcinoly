-- 1. link_folders
CREATE TABLE public.link_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.link_folders TO authenticated;
GRANT ALL ON public.link_folders TO service_role;
ALTER TABLE public.link_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own link_folders" ON public.link_folders
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS link_folders_user_id_idx ON public.link_folders(user_id);

-- 2. links.folder_id
ALTER TABLE public.links
  ADD COLUMN folder_id uuid REFERENCES public.link_folders(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS links_folder_id_idx ON public.links(folder_id);
