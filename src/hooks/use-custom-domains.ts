import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type CustomDomainRow = {
  id: string;
  domain: string;
  is_primary: boolean;
  verification_status: "pending" | "verified" | "failed";
};

/**
 * Load the current user's custom_domains for populating a Domain <Select>.
 * Verified domains are selectable; unverified ones are surfaced but disabled.
 */
export function useCustomDomains() {
  const { user } = useAuth();
  const [domains, setDomains] = useState<CustomDomainRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setDomains([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("custom_domains")
        .select("id, domain, is_primary, verification_status")
        .eq("user_id", user.id)
        .order("is_primary", { ascending: false })
        .order("domain", { ascending: true });
      if (cancelled) return;
      setDomains((data ?? []) as CustomDomainRow[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return { domains, loading };
}

/** The Select value we use to represent "default domain" (domain_id = null). */
export const DEFAULT_DOMAIN_VALUE = "__default__";

export function domainIdToSelectValue(domainId: string | null | undefined): string {
  return domainId ? domainId : DEFAULT_DOMAIN_VALUE;
}

export function selectValueToDomainId(value: string): string | null {
  return value === DEFAULT_DOMAIN_VALUE ? null : value;
}
