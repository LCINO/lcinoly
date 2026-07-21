import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type UncategorizedKind = "links" | "bio";

const DEFAULT_LABEL = "Uncategorized";

function settingKey(kind: UncategorizedKind): string {
  return kind === "links"
    ? "links_uncategorized_label"
    : "bio_uncategorized_label";
}

function queryKey(kind: UncategorizedKind) {
  return ["app_settings", settingKey(kind)] as const;
}

async function fetchLabel(kind: UncategorizedKind): Promise<string> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value_text")
    .eq("key", settingKey(kind))
    .maybeSingle();
  if (error) throw error;
  const v = (data?.value_text ?? "").trim();
  return v.length > 0 ? v : DEFAULT_LABEL;
}

/**
 * Returns the current "Uncategorized" label for either the Links or Bio Pages
 * surface. The value is stored in `app_settings` (key
 * `links_uncategorized_label` / `bio_uncategorized_label`) and is admin-editable;
 * everyone can read it.
 */
export function useUncategorizedLabel(kind: UncategorizedKind) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: queryKey(kind),
    queryFn: () => fetchLabel(kind),
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });

  async function rename(next: string): Promise<{ error: string | null }> {
    const trimmed = next.trim();
    if (!trimmed) return { error: "Name is required" };
    if (trimmed.length > 60) return { error: "Name is too long" };
    const { error } = await supabase.from("app_settings").upsert(
      {
        key: settingKey(kind),
        value_text: trimmed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) return { error: error.message || "Failed to rename" };
    await qc.invalidateQueries({ queryKey: queryKey(kind) });
    return { error: null };
  }

  return {
    label: q.data ?? DEFAULT_LABEL,
    isLoading: q.isLoading,
    refetch: q.refetch,
    rename,
  };
}
