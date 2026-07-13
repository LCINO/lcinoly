import { getDefaultShortDomain } from "@/config/app";

/**
 * Build the public absolute URL for a bio page. Mirrors the logic used
 * inline in the editor's `bioUrlPreview` so every "View" / "Preview live
 * page" affordance opens the correct host based on the bio page's
 * assigned domain — not the current dashboard origin.
 *
 *  - No custom domain → `https://<default-short-domain>/<username>`
 *  - Custom domain, path style → `https://<domain>/<username>`
 *  - Custom domain, subdomain style → `https://bio.<domain>/<username>`
 */
export function buildBioUrl(
  username: string,
  domain?: string | null,
  useSubdomain?: boolean | null,
): string {
  const uname = (username ?? "").trim();
  const host = (domain && domain.trim()) || null;
  if (!host) {
    return `https://${getDefaultShortDomain()}/${uname}`;
  }
  return useSubdomain
    ? `https://bio.${host}/${uname}`
    : `https://${host}/${uname}`;
}
