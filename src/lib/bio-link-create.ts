// Create-or-reuse a short link on behalf of a bio-page Link Button block.
// Reuses the same duplicate-detection logic and safety checks as the manual
// Create Link page so bio-page-created links are just as safe.

import { supabase } from "@/integrations/supabase/client";
import { checkUrlSafety, faviconUrlFor } from "@/lib/url-safety";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateShortCode(length = 6): string {
  let out = "";
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) out += ALPHABET[array[i] % ALPHABET.length];
  return out;
}

/**
 * Normalize URLs for duplicate comparison. Kept in sync with the Create Link
 * page's `normalizeUrlForDuplicateCheck`.
 */
export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const scheme = u.protocol.toLowerCase();
    let host = u.hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    const isDefaultPort =
      (scheme === "http:" && (u.port === "" || u.port === "80")) ||
      (scheme === "https:" && (u.port === "" || u.port === "443"));
    const port = isDefaultPort ? "" : `:${u.port}`;
    let pathname = u.pathname || "/";
    if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
    return `${scheme}//${host}${port}${pathname}${u.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

export function isValidHttpUrl(raw: string): boolean {
  const v = raw.trim();
  if (!/^https?:\/\/.+/i.test(v)) return false;
  try {
    new URL(v);
    return true;
  } catch {
    return false;
  }
}

export type EnsureLinkResult =
  | { ok: true; link_id: string; reused: boolean }
  | { ok: false; error: string };

/**
 * Return an existing link_id if the current user already has a link with the
 * same normalized URL, otherwise create a new short link (with the same
 * safety and rate-limit checks as the Create Link page) and return its id.
 */
export async function ensureLinkForBio(
  userId: string,
  rawUrl: string,
  optionalTitle?: string | null,
): Promise<EnsureLinkResult> {
  if (!isValidHttpUrl(rawUrl)) {
    return { ok: false, error: "Enter a valid URL starting with http:// or https://" };
  }
  const parsedUrl = rawUrl.trim();
  const normalized = normalizeUrl(parsedUrl);
  if (!normalized) return { ok: false, error: "Invalid URL" };

  // 1) Duplicate check — reuse an existing link if possible.
  const { data: existing, error: existingErr } = await supabase
    .from("links")
    .select("id, original_url")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (existingErr) return { ok: false, error: existingErr.message };
  const hit = (existing ?? []).find((r) => normalizeUrl(r.original_url) === normalized);
  if (hit) return { ok: true, link_id: hit.id, reused: true };

  // 2) Safety: remote Google Safe Browsing first, then local heuristic.
  try {
    const { data: sbData, error: sbErr } = await supabase.functions.invoke(
      "check-url-safety",
      { body: { url: parsedUrl } },
    );
    if (!sbErr && sbData && sbData.safe === false) {
      const threat = String(sbData.threatType ?? "UNKNOWN")
        .toLowerCase()
        .replace(/_/g, " ");
      return {
        ok: false,
        error: `This URL was flagged as potentially unsafe (detected: ${threat}) and cannot be shortened.`,
      };
    }
  } catch (err) {
    // Fail open — the local heuristic below still applies.
    console.warn("Safe Browsing check failed, proceeding:", err);
  }
  const safety = checkUrlSafety(parsedUrl);
  if (!safety.safe) return { ok: false, error: safety.reason };

  // 3) Rate limit — same bucket as manual link creation.
  const rl = await getRateLimitSetting("create_link");
  const { data: allowed, error: rlErr } = await supabase.rpc("check_rate_limit", {
    _action_type: "create_link",
    _max_actions: rl.max_actions,
    _window_seconds: rl.window_seconds,
  });
  if (rlErr) return { ok: false, error: "Could not verify rate limit, please retry" };
  if (allowed === false) {
    return {
      ok: false,
      error: "Link creation rate limit reached. Try again in a moment.",
    };
  }

  // 4) Pick a unique short code (also avoiding bio-page username collisions).
  let shortCode = generateShortCode();
  for (let attempts = 0; attempts < 5; attempts++) {
    const { data: ok } = await supabase.rpc("is_short_code_available", {
      _code: shortCode,
    });
    if (ok !== false) break;
    shortCode = generateShortCode();
  }

  // 5) Insert.
  const { data, error } = await supabase
    .from("links")
    .insert({
      user_id: userId,
      original_url: parsedUrl,
      short_code: shortCode,
      custom_alias: false,
      is_active: true,
      is_safe: true,
      click_count: 0,
      favicon_url: faviconUrlFor(parsedUrl),
      title: (optionalTitle ?? "").trim() || null,
    })
    .select("id")
    .single();
  if (error || !data) {
    return { ok: false, error: error?.message ?? "Failed to create short link" };
  }
  return { ok: true, link_id: data.id, reused: false };
}
