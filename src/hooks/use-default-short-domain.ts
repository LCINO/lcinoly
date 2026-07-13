import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ENV_DEFAULT_SHORT_DOMAIN,
  setDefaultShortDomain,
  getDefaultShortDomain,
} from "@/config/app";

const QUERY_KEY = ["app_settings", "default_short_domain"] as const;

async function fetchDefaultShortDomain(): Promise<string> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value_text")
    .eq("key", "default_short_domain")
    .maybeSingle();
  if (error) throw error;
  const v = (data?.value_text ?? "").trim();
  return v.length > 0 ? v : ENV_DEFAULT_SHORT_DOMAIN;
}

/**
 * React Query hook that returns the current default short domain
 * (admin-configurable via `app_settings`). Falls back to the env-var value
 * on error or when the row is missing.
 */
export function useDefaultShortDomain() {
  const q = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchDefaultShortDomain,
    staleTime: 10 * 60 * 1000, // 10 min — this rarely changes
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });
  return {
    domain: q.data ?? getDefaultShortDomain(),
    isLoading: q.isLoading,
    refetch: q.refetch,
  };
}

/** Mount once near the app root to push the DB value into `buildShortUrl`. */
export function useSyncDefaultShortDomain() {
  const { domain } = useDefaultShortDomain();
  useEffect(() => {
    setDefaultShortDomain(domain);
  }, [domain]);
}

export const DEFAULT_SHORT_DOMAIN_QUERY_KEY = QUERY_KEY;
