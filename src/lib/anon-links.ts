// Anonymous ("claimable") link creation used by the marketing homepage hero.
// A logged-out visitor gets a random session id stored in localStorage; links
// they create are stored unowned and can later be claimed by their account.

import { supabase } from "@/integrations/supabase/client";
import { checkUrlSafety, faviconUrlFor } from "@/lib/url-safety";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";
import { isValidHttpUrl } from "@/lib/bio-link-create";

export const ANON_SESSION_KEY = "lcinoly_anon_session";

export function getAnonSessionId(): string | null {
  try {
    let v = window.localStorage.getItem(ANON_SESSION_KEY);
    if (!v) {
      v = crypto.randomUUID();
      window.localStorage.setItem(ANON_SESSION_KEY, v);
    }
    return v;
  } catch {
    return null;
  }
}

export function clearAnonSessionId() {
  try {
    window.localStorage.removeItem(ANON_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

async function hashKey(key: string): Promise<string | undefined> {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}

export type AnonLinkResult =
  | { ok: true; shortCode: string }
  | { ok: false; error: string; rateLimited?: boolean };

export async function createAnonymousLink(rawUrl: string): Promise<AnonLinkResult> {
  const url = rawUrl.trim();
  if (!isValidHttpUrl(url)) {
    return { ok: false, error: "Enter a valid URL starting with http:// or https://" };
  }

  // Remote Safe Browsing check first (fails open), then the local heuristic.
  try {
    const { data, error } = await supabase.functions.invoke("check-url-safety", {
      body: { url },
    });
    if (!error && data && data.safe === false) {
      const threat = String(data.threatType ?? "UNKNOWN").toLowerCase().replace(/_/g, " ");
      return {
        ok: false,
        error: `This URL was flagged as potentially unsafe (detected: ${threat}) and cannot be shortened.`,
      };
    }
  } catch {
    /* fail open */
  }

  const safety = checkUrlSafety(url);
  if (!safety.safe) return { ok: false, error: safety.reason };

  const sessionId = getAnonSessionId();
  if (!sessionId) {
    return { ok: false, error: "Your browser blocked local storage, so we cannot save this link." };
  }

  const ipHash = await hashKey(sessionId);
  const rl = await getRateLimitSetting("create_link_anon");

  const { data, error } = await supabase.rpc("create_anonymous_link", {
    _url: url,
    _anon_session_id: sessionId,
    _ip_hash: ipHash,
    _max_actions: rl.max_actions,
    _window_seconds: rl.window_seconds,
    _favicon_url: faviconUrlFor(url) ?? undefined,
  });

  if (error) return { ok: false, error: "Could not create the link right now. Please try again." };

  const res = (data ?? {}) as { ok?: boolean; short_code?: string; error_code?: string };
  if (res.ok && res.short_code) return { ok: true, shortCode: res.short_code };

  if (res.error_code === "rate_limited") {
    return {
      ok: false,
      rateLimited: true,
      error: "You've created a few links already — sign up free to keep going.",
    };
  }
  if (res.error_code === "invalid_url") {
    return { ok: false, error: "Enter a valid URL starting with http:// or https://" };
  }
  return { ok: false, error: "Could not create the link right now. Please try again." };
}

/** Attach any links created in this browser session to the signed-in account. */
export async function claimAnonymousLinks(): Promise<number> {
  let sessionId: string | null = null;
  try {
    sessionId = window.localStorage.getItem(ANON_SESSION_KEY);
  } catch {
    return 0;
  }
  if (!sessionId) return 0;

  const { data, error } = await supabase.rpc("claim_anonymous_links", {
    _anon_session_id: sessionId,
  });
  if (error) return 0;
  clearAnonSessionId();
  return typeof data === "number" ? data : 0;
}
