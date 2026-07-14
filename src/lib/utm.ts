// Shared query-string helpers for the redirect path.
//
// Both UTM tagging and conversion tracking (`lc_cid`) need to merge extra
// parameters into a destination URL that may already have its own query
// string. Keep this logic in one place so `?` vs `&` handling, encoding, and
// fallbacks stay identical across call sites.

export type UtmParams = {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  utm_content?: string | null;
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

export function hasAnyUtm(u: UtmParams | null | undefined): boolean {
  if (!u) return false;
  return UTM_KEYS.some((k) => {
    const v = u[k];
    return typeof v === "string" && v.trim().length > 0;
  });
}

/**
 * Return the non-empty, trimmed UTM entries as [key, value] pairs. Empty /
 * whitespace-only fields are dropped so we never emit `utm_x=`.
 */
export function utmEntries(u: UtmParams | null | undefined): Array<[string, string]> {
  if (!u) return [];
  const out: Array<[string, string]> = [];
  for (const k of UTM_KEYS) {
    const v = u[k];
    if (typeof v === "string" && v.trim().length > 0) out.push([k, v.trim()]);
  }
  return out;
}

/**
 * Merge extra query parameters into `target`, correctly handling URLs that
 * already have their own `?query` string. Falls back to string concatenation
 * if the URL is unparseable — never throws.
 *
 * Existing keys are overwritten by `params` (last write wins).
 */
export function appendQueryParams(
  target: string,
  params: Array<[string, string]>,
): string {
  if (params.length === 0) return target;
  try {
    const u = new URL(target);
    for (const [k, v] of params) {
      u.searchParams.set(k, v);
    }
    return u.toString();
  } catch {
    let out = target;
    let sep = out.includes("?") ? "&" : "?";
    for (const [k, v] of params) {
      out += `${sep}${encodeURIComponent(k)}=${encodeURIComponent(v)}`;
      sep = "&";
    }
    return out;
  }
}

/**
 * Build the final redirect URL by appending UTM params (from the link record)
 * and, when conversion tracking is enabled, a per-click `lc_cid` UUID.
 */
export function buildFinalUrl(
  target: string,
  utm: UtmParams | null | undefined,
  clientClickId?: string | null,
): string {
  const params: Array<[string, string]> = utmEntries(utm);
  if (clientClickId) params.push(["lc_cid", clientClickId]);
  return appendQueryParams(target, params);
}
