import { useIsAdmin } from "@/hooks/use-is-admin";

/**
 * Reusable check for whether the current signed-in user is exempt from
 * per-user usage limits (bio page cap, link-creation rate limit, and any
 * future per-user cap). Returns `null` while loading, `true` for admins,
 * `false` otherwise.
 *
 * Note: the anonymous-visitor "Redirect visits" rate limit is keyed on a
 * hashed client identifier, not on a signed-in user, so it is intentionally
 * NOT gated by this hook.
 */
export function useIsExemptFromLimits(): boolean | null {
  return useIsAdmin();
}
