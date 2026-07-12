import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PWA_EVENTS = [
  "prompt_shown",
  "prompt_accepted",
  "prompt_dismissed",
  "installed",
  "ios_instructions_shown",
] as const;
export type PwaEvent = (typeof PWA_EVENTS)[number];

type AuthedContext = Parameters<Parameters<ReturnType<typeof createServerFn>["middleware"]>[0][number]["server"]>[0] extends never
  ? never
  : never;
// Fall back to a minimal shape — the real ctx is typed by requireSupabaseAuth at each callsite.
async function assertAdmin(context: {
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => Promise<{ data: boolean | null; error: unknown }> };
  userId: string;
}) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || data !== true) {
    throw new Response("Forbidden", { status: 403 });
  }
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type _UnusedAuthedContext = AuthedContext;

/** Total counts + daily time-series + return rates for the admin dashboard. */
export const getPwaAnalytics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { days: number }) => ({
    days: Math.min(365, Math.max(1, Math.floor(input.days))),
  }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const end = new Date();
    const start = new Date(end.getTime() - data.days * 86400 * 1000);
    const startIso = start.toISOString();
    const endIso = end.toISOString();

    const [countsRes, dailyRes, ratesRes] = await Promise.all([
      context.supabase.rpc("admin_pwa_event_counts", { _start: startIso, _end: endIso }),
      context.supabase.rpc("admin_pwa_daily_events", { _start: startIso, _end: endIso }),
      context.supabase.rpc("admin_pwa_return_rates"),
    ]);

    if (countsRes.error) throw countsRes.error;
    if (dailyRes.error) throw dailyRes.error;
    if (ratesRes.error) throw ratesRes.error;

    return {
      counts: (countsRes.data ?? []) as Array<{ event: PwaEvent; count: number }>,
      daily: (dailyRes.data ?? []) as Array<{ day: string; event: PwaEvent; count: number }>,
      returnRates: (ratesRes.data ?? []) as Array<{
        window_days: number;
        installed_users: number;
        returned_users: number;
        rate: number;
      }>,
      range: { start: startIso, end: endIso },
    };
  });

/** Admin CSV export of the full pwa_install_events table (bounded rows). */
export const exportPwaEventsCsv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { days?: number }) => ({
    days: Math.min(365, Math.max(1, Math.floor(input.days ?? 90))),
  }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const since = new Date(Date.now() - data.days * 86400 * 1000).toISOString();

    const { data: rows, error } = await context.supabase
      .from("pwa_install_events")
      .select("id, created_at, event, platform, user_id, session_id, user_agent")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(50000);

    if (error) throw error;

    const headers = ["id", "created_at", "event", "platform", "user_id", "session_id", "user_agent"];
    const escape = (v: unknown) => {
      if (v === null || v === undefined) return "";
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [headers.join(",")];
    for (const row of rows ?? []) {
      lines.push(headers.map((h) => escape((row as Record<string, unknown>)[h])).join(","));
    }
    return { csv: lines.join("\n"), rowCount: rows?.length ?? 0 };
  });

/**
 * Returns the most recent time this user dismissed the install prompt.
 * Used to rate-limit re-prompting the same signed-in user across sessions.
 */
export const getLastInstallDismissal = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("pwa_last_dismissed_at");
    if (error) throw error;
    return { lastDismissedAt: (data as string | null) ?? null };
  });
