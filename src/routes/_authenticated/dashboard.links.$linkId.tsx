import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/dashboard/links/$linkId")({
  component: () => <Outlet />,
});
