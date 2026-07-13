import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * If the current hostname matches a verified custom_domains entry with
 * favicon_url set, swap the app's <link rel="icon"> for that favicon.
 * Falls back to the app default otherwise. Runs once per hostname.
 */
export function useDomainFavicon() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = window.location.hostname;
    if (!host) return;
    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_domain_status_by_hostname",
          { _host: host },
        );
        if (cancelled || error) return;
        const row = Array.isArray(data) ? data[0] : null;
        const url = row?.favicon_url as string | null | undefined;
        if (!url) return;
        setFavicon(url);
      } catch {
        // Silent fallback to default favicon.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);
}

function setFavicon(href: string) {
  const existing = document.querySelectorAll<HTMLLinkElement>(
    'link[rel~="icon"]',
  );
  existing.forEach((el) => el.parentNode?.removeChild(el));
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  document.head.appendChild(link);
}
