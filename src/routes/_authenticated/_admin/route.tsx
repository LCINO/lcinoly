import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { assertAdmin } from "@/lib/admin.functions";

/**
 * Pathless layout that gates every child route on server-verified admin
 * status. beforeLoad runs before any child component renders or fetches
 * data, so non-admins are redirected without a content flash. Because the
 * check runs server-side via `assertAdmin`, hiding this file client-side
 * cannot bypass the gate.
 */
export const Route = createFileRoute("/_authenticated/_admin")({
  beforeLoad: async () => {
    try {
      await assertAdmin();
    } catch {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: () => <Outlet />,
});
