// Central config. The default short-link host is what we serve on when a link
// has no custom domain assigned (domain_id = null).
//
// Priority order at runtime:
//   1. Value from `app_settings.default_short_domain` (admin-editable in-app,
//      pushed here by `useSyncDefaultShortDomain` on app boot).
//   2. VITE_DEFAULT_SHORT_DOMAIN build-time env var (last-resort fallback).
//   3. Hardcoded "lcinoly.lovable.app".
export const ENV_DEFAULT_SHORT_DOMAIN =
  (import.meta.env.VITE_DEFAULT_SHORT_DOMAIN as string | undefined) ??
  "lcinoly.lovable.app";

let runtimeDefaultShortDomain: string | null = null;

/** Called by `useSyncDefaultShortDomain` once the DB value loads. */
export function setDefaultShortDomain(value: string | null | undefined): void {
  const v = (value ?? "").trim();
  runtimeDefaultShortDomain = v.length > 0 ? v : null;
}

/** Read the currently active default short domain (DB value if set, else env). */
export function getDefaultShortDomain(): string {
  return runtimeDefaultShortDomain ?? ENV_DEFAULT_SHORT_DOMAIN;
}

/**
 * Build the public short-link URL for a given short_code.
 *
 * `domain` should be the hostname resolved from the link's own `domain_id`
 * (pass null/undefined for links on the default domain). We never use
 * `window.location.origin` — that would be wrong whenever the dashboard is
 * loaded on a hostname different from the link's actual domain.
 */
export function buildShortUrl(
  shortCode: string,
  domain?: string | null,
): string {
  const host = (domain && domain.trim()) || getDefaultShortDomain();
  return `https://${host}/${shortCode}`;
}
