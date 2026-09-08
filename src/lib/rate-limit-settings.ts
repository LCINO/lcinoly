import { supabase } from "@/integrations/supabase/client";

export type RateLimitKey = "create_link" | "redirect" | "create_link_anon";

export type RateLimitSetting = {
  key: RateLimitKey;
  max_actions: number;
  window_seconds: number;
};

const DEFAULTS: Record<RateLimitKey, RateLimitSetting> = {
  create_link: { key: "create_link", max_actions: 20, window_seconds: 3600 },
  redirect: { key: "redirect", max_actions: 60, window_seconds: 60 },
  create_link_anon: { key: "create_link_anon", max_actions: 5, window_seconds: 3600 },
};

/**
 * Fetch a single rate-limit setting. Falls back to hard-coded defaults if the
 * table isn't reachable — the check_rate_limit RPCs still enforce whatever
 * value is passed to them, so this never fails-open silently on the server.
 */
export async function getRateLimitSetting(
  key: RateLimitKey,
): Promise<RateLimitSetting> {
  const { data, error } = await supabase
    .from("rate_limit_settings")
    .select("key, max_actions, window_seconds")
    .eq("key", key)
    .maybeSingle();
  if (error || !data) return DEFAULTS[key];
  return {
    key: data.key as RateLimitKey,
    max_actions: data.max_actions,
    window_seconds: data.window_seconds,
  };
}
