// Central config. The default short-link host is what we serve on when a link
// has no custom domain assigned (domain_id = null). Override via
// VITE_DEFAULT_SHORT_DOMAIN if you rebrand the canonical production host.
export const DEFAULT_SHORT_DOMAIN =
  (import.meta.env.VITE_DEFAULT_SHORT_DOMAIN as string | undefined) ??
  "lcinoly.lovable.app";

/**
 * Build the public short-link URL for a given short_code.
 *
 * The URL is derived from the link's own `domain_id` (resolved to a hostname
 * by the caller), NOT from `window.location.origin`. This matters when the
 * dashboard is loaded on a custom domain — otherwise every displayed short
 * URL would incorrectly show that domain regardless of which domain the link
 * actually belongs to.
 *
 * Pass `null` / `undefined` for links on the default domain.
 */
export function buildShortUrl(
  shortCode: string,
  domain?: string | null,
): string {
  const host = (domain && domain.trim()) || DEFAULT_SHORT_DOMAIN;
  return `https://${host}/${shortCode}`;
}
