import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useIsAdmin } from "@/hooks/use-is-admin";

/**
 * Auth gate for admin-only pages.
 *
 * Returns:
 *   - "loading" while we don't know yet — render a skeleton
 *   - "ok"      when the caller is an admin — render the page
 *   - "denied"  when the caller is signed in but not an admin — the hook
 *               kicks off a redirect to /dashboard; render a small link
 *               fallback in case the router transition is delayed.
 */
export function useAdminGate(): "loading" | "ok" | "denied" {
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAdmin === false) {
      navigate({ to: "/dashboard", replace: true });
    }
  }, [isAdmin, navigate]);

  if (isAdmin === null) return "loading";
  return isAdmin ? "ok" : "denied";
}
