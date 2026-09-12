import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const FEATURE_KEY = "analytics_summary";

export type AnalyticsSummaryResult =
  | { ok: true; summary: string; generated_at: string }
  | { ok: false; error: "no_data" | "generation_failed" };

function pct(curr: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

function topOf(counts: Record<string, number>, n: number) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, clicks]) => ({ label, clicks }));
}

/**
 * Builds a structured snapshot of the caller's real click data for the given
 * range, asks the shared AI router (feature key 'analytics_summary') to narrate
 * it, and caches the result per (user, date range). Fails open: any failure
 * returns a typed error the widget renders inline.
 */
export const generateAnalyticsSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { days: number }) => ({
    days: Math.min(365, Math.max(1, Math.floor(input.days || 30))),
  }))
  .handler(async ({ data, context }): Promise<AnalyticsSummaryResult> => {
    const { supabase, userId } = context;
    const days = data.days;

    const { data: links } = await supabase
      .from("links")
      .select("id, short_code, title")
      .eq("user_id", userId);
    const linkList = links ?? [];
    if (linkList.length === 0) return { ok: false, error: "no_data" };
    const ids = linkList.map((l) => l.id);

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const since = new Date(startOfToday);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const prevSince = new Date(since);
    prevSince.setUTCDate(prevSince.getUTCDate() - days);

    const { data: rows, error: rowsErr } = await supabase
      .from("clicks")
      .select("link_id, clicked_at, country, device_type, browser")
      .in("link_id", ids)
      .gte("clicked_at", prevSince.toISOString())
      .limit(50000);
    if (rowsErr) {
      console.error("[analytics-summary] clicks query failed:", rowsErr);
      return { ok: false, error: "generation_failed" };
    }

    const sinceMs = since.getTime();
    const titleFor = new Map(
      linkList.map((l) => [l.id, l.title?.trim() || `/${l.short_code}`] as const),
    );

    let total = 0;
    let prevTotal = 0;
    const perLink: Record<string, number> = {};
    const perLinkPrev: Record<string, number> = {};
    const perCountry: Record<string, number> = {};
    const perDevice: Record<string, number> = {};
    const perBrowser: Record<string, number> = {};
    const perDay: Record<string, number> = {};

    for (const r of rows ?? []) {
      const name = titleFor.get(r.link_id) ?? "Unknown link";
      const t = new Date(r.clicked_at).getTime();
      if (t >= sinceMs) {
        total += 1;
        perLink[name] = (perLink[name] ?? 0) + 1;
        const c = r.country || "Unknown";
        const d = r.device_type || "Unknown";
        const b = r.browser || "Unknown";
        perCountry[c] = (perCountry[c] ?? 0) + 1;
        perDevice[d] = (perDevice[d] ?? 0) + 1;
        perBrowser[b] = (perBrowser[b] ?? 0) + 1;
        const day = new Date(r.clicked_at).toISOString().slice(0, 10);
        perDay[day] = (perDay[day] ?? 0) + 1;
      } else {
        prevTotal += 1;
        perLinkPrev[name] = (perLinkPrev[name] ?? 0) + 1;
      }
    }

    if (total === 0) return { ok: false, error: "no_data" };

    const avgPerDay = total / days;
    let spike: { date: string; clicks: number } | null = null;
    for (const [date, clicks] of Object.entries(perDay)) {
      if (clicks >= avgPerDay * 2 && clicks >= 5 && (!spike || clicks > spike.clicks)) {
        spike = { date, clicks };
      }
    }

    const snapshot = {
      period_days: days,
      period_start: since.toISOString().slice(0, 10),
      period_end: startOfToday.toISOString().slice(0, 10),
      total_clicks: total,
      total_clicks_prior_period: prevTotal,
      total_change_vs_prior_period_pct: pct(total, prevTotal),
      average_clicks_per_day: Math.round(avgPerDay * 10) / 10,
      top_links: topOf(perLink, 3).map((l) => ({
        ...l,
        share_pct: Math.round((l.clicks / total) * 1000) / 10,
        change_vs_prior_period_pct: pct(l.clicks, perLinkPrev[l.label] ?? 0),
      })),
      top_countries: topOf(perCountry, 3),
      device_split: topOf(perDevice, 4),
      browser_split: topOf(perBrowser, 4),
      notable_spike_day: spike,
    };

    const { callAI } = await import("@/lib/ai-provider.server");
    const raw = await callAI(
      FEATURE_KEY,
      [
        {
          role: "system",
          content:
            "You are an analytics writer for a link shortener. Write a short plain-prose summary of 3 to 5 sentences. " +
            "CRITICAL HONESTY RULE: use ONLY the numbers and names present in the JSON the user provides. " +
            "Never invent statistics, trends, dates, countries, devices, or causes that are not in that data. " +
            "If a value is null or missing, simply do not mention it. No bullet points, no headings, no markdown, " +
            "no wrapping quotes. Address the link owner as 'you'. Be concrete and actionable.",
        },
        { role: "user", content: JSON.stringify(snapshot) },
      ],
      { temperature: 0.4 },
    );

    const summary = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
    if (!summary) return { ok: false, error: "generation_failed" };

    const generated_at = new Date().toISOString();
    const { error: cacheErr } = await supabase
      .from("ai_analytics_summaries")
      .upsert(
        { user_id: userId, date_range_days: days, summary, generated_at },
        { onConflict: "user_id,date_range_days" },
      );
    if (cacheErr) console.error("[analytics-summary] cache write failed:", cacheErr);

    return { ok: true, summary, generated_at };
  });
