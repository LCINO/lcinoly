// Analytics summary generator.
//
// Hosted INSIDE an existing edge function (suggest-og-description) as an extra
// action, because this project is at its edge-function limit and the app's own
// server runtime does not receive LOVABLE_API_KEY / SUPABASE_SERVICE_ROLE_KEY.
// Running here keeps AI credential access identical to every other AI feature.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callAI } from "./ai-provider.ts";

export const ANALYTICS_FEATURE_KEY = "analytics_summary";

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
 * @param req the incoming request (used for the caller's Authorization header)
 * @param daysRaw requested date range in days
 */
export async function handleAnalyticsSummary(req: Request, daysRaw: unknown) {
  const days = Math.min(365, Math.max(1, Math.floor(Number(daysRaw) || 30)));

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authHeader = req.headers.get("Authorization") ?? "";

  // Distinguishable server-side diagnostics for the missing-credential mode.
  if (!supabaseUrl || !anonKey) {
    console.error(
      "[analytics-summary] MISSING_CREDENTIALS: SUPABASE_URL or SUPABASE_ANON_KEY not present in this runtime",
    );
    return { ok: false, error: "generation_failed" };
  }
  if (!Deno.env.get("LOVABLE_API_KEY")) {
    console.error(
      "[analytics-summary] MISSING_CREDENTIALS: LOVABLE_API_KEY not present in this runtime — no AI request will be made",
    );
  }
  if (!authHeader) {
    console.error("[analytics-summary] MISSING_CREDENTIALS: no Authorization header on request");
    return { ok: false, error: "generation_failed" };
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (userErr || !userId) {
    console.error("[analytics-summary] unauthenticated caller:", userErr);
    return { ok: false, error: "generation_failed" };
  }

  const { data: links, error: linksErr } = await supabase
    .from("links")
    .select("id, short_code, title")
    .eq("user_id", userId);
  if (linksErr) {
    console.error("[analytics-summary] links query failed:", linksErr);
    return { ok: false, error: "generation_failed" };
  }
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
    linkList.map((l) => [l.id, (l.title || "").trim() || `/${l.short_code}`] as const),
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
    const ts = new Date(r.clicked_at as string).getTime();
    const label = titleFor.get(r.link_id as string) ?? "Unknown link";
    if (ts < sinceMs) {
      prevTotal++;
      perLinkPrev[label] = (perLinkPrev[label] ?? 0) + 1;
      continue;
    }
    total++;
    perLink[label] = (perLink[label] ?? 0) + 1;
    perCountry[(r.country as string) || "Unknown"] =
      (perCountry[(r.country as string) || "Unknown"] ?? 0) + 1;
    perDevice[(r.device_type as string) || "Unknown"] =
      (perDevice[(r.device_type as string) || "Unknown"] ?? 0) + 1;
    perBrowser[(r.browser as string) || "Unknown"] =
      (perBrowser[(r.browser as string) || "Unknown"] ?? 0) + 1;
    const day = new Date(ts).toISOString().slice(0, 10);
    perDay[day] = (perDay[day] ?? 0) + 1;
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
    total_links: linkList.length,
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

  const raw = await callAI(
    ANALYTICS_FEATURE_KEY,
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
    { temperature: 0.4, timeoutMs: 25000 },
  );

  const summary = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!summary) {
    console.error(
      "[analytics-summary] AI_CALL_FAILED: callAI returned no content for feature 'analytics_summary'",
    );
    return { ok: false, error: "generation_failed" };
  }

  const generated_at = new Date().toISOString();
  const { error: cacheErr } = await supabase
    .from("ai_analytics_summaries")
    .upsert(
      { user_id: userId, date_range_days: days, summary, generated_at },
      { onConflict: "user_id,date_range_days" },
    );
  if (cacheErr) console.error("[analytics-summary] cache write failed:", cacheErr);

  return { ok: true, summary, generated_at };
}
