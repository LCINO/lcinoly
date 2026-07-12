import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type Profile = {
  display_name: string | null;
  avatar_url: string | null;
};

export function profileQueryKey(userId: string | undefined) {
  return ["profile", userId ?? "anon"] as const;
}

export function useProfile() {
  const { user } = useAuth();
  const userId = user?.id;
  const query = useQuery({
    queryKey: profileQueryKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return {
        display_name: data?.display_name ?? null,
        avatar_url: data?.avatar_url ?? null,
      };
    },
    staleTime: 30_000,
  });
  return query;
}

export function useInvalidateProfile() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return () => qc.invalidateQueries({ queryKey: profileQueryKey(user?.id) });
}
