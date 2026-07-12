import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Server-side admin gate. Verifies the caller has the `admin` role via the
 * `has_role` SECURITY DEFINER function. Throws a 403 Response when the caller
 * is signed in but not an admin. The bearer-token middleware ensures an
 * unauthenticated caller never reaches the handler (401 from requireSupabaseAuth).
 */
export const assertAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || data !== true) {
      throw new Response("Forbidden", { status: 403 });
    }
    return { ok: true as const };
  });
