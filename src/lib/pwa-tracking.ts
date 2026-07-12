import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "lcinoly.pwa.session_id";
const DISMISSED_AT_KEY = "lcinoly.pwa.dismissed_at";
const VISIT_LOGGED_KEY = "lcinoly.pwa.visit_logged_on";

/** Suppress prompt for this many days after a dismissal. */
export const INSTALL_DISMISS_COOLDOWN_DAYS = 14;

export type InstallEvent =
  | "prompt_shown"
  | "prompt_accepted"
  | "prompt_dismissed"
  | "installed"
  | "ios_instructions_shown";

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id =
      globalThis.crypto?.randomUUID?.() ?? `s_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    return `s_${Date.now()}`;
  }
}

export function detectPlatform(): string {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/windows/i.test(ua)) return "windows";
  if (/mac/i.test(ua)) return "macos";
  if (/linux/i.test(ua)) return "linux";
  return "other";
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Local dismissal cache so anonymous / offline users are still throttled. */
export function markDismissedLocally() {
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function readLocalDismissedAt(): number | null {
  try {
    const v = localStorage.getItem(DISMISSED_AT_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function isCooldownActive(dismissedAt: number | Date | null): boolean {
  if (!dismissedAt) return false;
  const ms = dismissedAt instanceof Date ? dismissedAt.getTime() : dismissedAt;
  return Date.now() - ms < INSTALL_DISMISS_COOLDOWN_DAYS * 86400 * 1000;
}

export async function logInstallEvent(event: InstallEvent, platformOverride?: string) {
  try {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : null;
    const { data: sessionData } = await supabase.auth.getSession();
    await supabase.from("pwa_install_events").insert({
      user_id: sessionData.session?.user?.id ?? null,
      event,
      platform: platformOverride ?? detectPlatform(),
      user_agent: ua,
      session_id: getOrCreateSessionId(),
    });
  } catch (err) {
    console.warn("Failed to log install event", err);
  }
}

/**
 * Records an "installed app opened" visit once per UTC day per user.
 * Called from the app shell when the app is running in standalone mode.
 */
export async function maybeLogInstalledVisit() {
  if (!isStandalone()) return;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) return;

    const today = new Date().toISOString().slice(0, 10);
    const cached = localStorage.getItem(VISIT_LOGGED_KEY);
    if (cached === `${userId}:${today}`) return;

    const { error } = await supabase.from("pwa_installed_visits").insert({
      user_id: userId,
      visited_on: today,
    });
    // Unique-violation just means we already logged today; treat as success.
    if (error && !/duplicate|unique/i.test(error.message)) {
      console.warn("visit log failed", error);
      return;
    }
    localStorage.setItem(VISIT_LOGGED_KEY, `${userId}:${today}`);
  } catch (err) {
    console.warn("Failed to log installed visit", err);
  }
}
