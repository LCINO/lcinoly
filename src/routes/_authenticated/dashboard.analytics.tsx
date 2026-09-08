import { AcquisitionChannelsChart } from "@/components/AcquisitionChannelsChart";
import { ClicksOverTimeCard, type ClicksSeriesRow } from "@/components/ClicksOverTimeCard";
import { RecentClicksStats } from "@/components/RecentClicksStats";
import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Info, Link2, MousePointerClick, Power, TrendingUp, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { MonthlyClicksChart } from "@/components/MonthlyClicksChart";
import { bucketClicks, bucketSince, type ClicksBucket } from "@/lib/clicks-bucketing";
import {
  ACQUISITION_CHANNEL_COLORS,
  categorizeReferrer,
  type AcquisitionChannel,
} from "@/lib/acquisition-channels";
import {
  BrowserBreakdownCard,
  DeviceBreakdownCard,
  OSBreakdownCard,
  TopCountriesCard,
  TopCitiesCard,
  TopLanguagesCard,
  useUniqueClicks,
} from "@/components/ClickBreakdowns";
import { ExportClicksButton } from "@/components/ExportClicksButton";
import { LiveClickstream } from "@/components/LiveClickstream";
import { useAuth } from "@/hooks/use-auth";
import { useCustomDomains } from "@/hooks/use-custom-domains";
import { buildShortUrl } from "@/config/app";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Tooltip as UITooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const Route = createFileRoute("/_authenticated/dashboard/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Lcinoly" }] }),
  component: AnalyticsPage,
});

type Range = "7" | "14" | "30" | "90";

type LinkLite = {
  id: string;
  short_code: string;
  title: string | null;
  original_url: string;
  click_count: number;
  is_active: boolean;
  domain_id: string | null;
};

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

type RecentClickRow = {
  id: string;
  clicked_at: string;
  referrer: string | null;
  link_id: string;
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

function AnalyticsPage() {
  const { user } = useAuth();
  const [links, setLinks] = useState<LinkLite[] | null>(null);
  const [range, setRange] = useState<Range>("7");
  const [chartBucket, setChartBucket] = useState<ClicksBucket>("day");
  const [series, setSeries] = useState<ClicksSeriesRow[] | null>(null);
  const [clicksToday, setClicksToday] = useState<number | null>(null);
  const [seriesError, setSeriesError] = useState(false);
  const [seriesReloadKey, setSeriesReloadKey] = useState(0);
  const [channelFilter, setChannelFilter] = useState<AcquisitionChannel | null>(null);
  const [recent, setRecent] = useState<RecentClickRow[] | null>(null);
  const { domains } = useCustomDomains();
  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.domain);
    return m;
  }, [domains]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, title, original_url, click_count, is_active, domain_id")
        .eq("user_id", user.id);
      if (cancelled) return;
      if (error) setLinks([]);
      else setLinks(data ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Clicks today
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) {
      setClicksToday(0);
      return;
    }
    let cancelled = false;
    const today = startOfDay(new Date()).toISOString();
    (async () => {
      const { count } = await supabase
        .from("clicks")
        .select("id", { count: "exact", head: true })
        .in("link_id", links.map((l) => l.id))
        .gte("clicked_at", today);
      if (!cancelled) setClicksToday(count ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [links]);

  // Time series — supports day / month / quarter / year bucketing. When
  // bucket !== "day" we widen the query window to cover the full bucket
  // range and let `bucketClicks` handle labelling + unique-visitor counts.
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) {
      setSeries([]);
      setSeriesError(false);
      return;
    }
    let cancelled = false;
    setSeries(null);
    setSeriesError(false);
    const days = parseInt(range, 10);
    const since = bucketSince(chartBucket, days);
    const limit = chartBucket === "day" ? 10000 : 50000;

    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("clicked_at, ip_hash")
        .in("link_id", links.map((l) => l.id))
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: true })
        .limit(limit);
      if (cancelled) return;
      if (error) {
        setSeriesError(true);
        setSeries([]);
        return;
      }
      setSeries(bucketClicks(data ?? [], chartBucket, days));
    })();
    return () => {
      cancelled = true;
    };
  }, [links, range, chartBucket, seriesReloadKey]);

  const summary = useMemo(() => {
    if (!links) return null;
    return {
      total: links.length,
      totalClicks: links.reduce((s, l) => s + l.click_count, 0),
      active: links.filter((l) => l.is_active).length,
    };
  }, [links]);

  const top5 = useMemo(() => {
    if (!links) return null;
    return [...links].sort((a, b) => b.click_count - a.click_count).slice(0, 5);
  }, [links]);

  // Scope for breakdown cards + unique-clicks stat. Respects both the link
  // set (all user's links) and the currently selected date range.
  const scope = useMemo(
    () => ({
      linkIds: links ? links.map((l) => l.id) : null,
      days: parseInt(range, 10),
    }),
    [links, range],
  );
  const uniqueClicks = useUniqueClicks(scope);

  const linkById = useMemo(() => {
    const m = new Map<string, LinkLite>();
    if (links) for (const l of links) m.set(l.id, l);
    return m;
  }, [links]);

  // Recent clicks across all links, scoped to the selected date range.
  // When an acquisition channel is selected, filter client-side (same pattern
  // as the link details page) so no server-side referrer regex is needed.
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) {
      setRecent([]);
      return;
    }
    let cancelled = false;
    setRecent(null);
    const days = parseInt(range, 10);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data } = await supabase
        .from("clicks")
        .select("id, clicked_at, referrer, link_id")
        .in("link_id", links.map((l) => l.id))
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: false })
        .limit(channelFilter ? 1000 : 10);
      if (cancelled) return;
      const rows = (data ?? []) as RecentClickRow[];
      const filtered = channelFilter
        ? rows.filter((r) => categorizeReferrer(r.referrer) === channelFilter).slice(0, 10)
        : rows.slice(0, 10);
      setRecent(filtered);
    })();
    return () => {
      cancelled = true;
    };
  }, [links, range, channelFilter]);

  

  return (
    <TooltipProvider delayDuration={100}>
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">
            <span className="gradient-text">Analytics</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Deep insight into your link performance.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard label="Total Links" value={summary?.total} icon={Link2} tone="indigo" />
        <SummaryCard label="Total Clicks" value={summary?.totalClicks} icon={MousePointerClick} tone="emerald" />
        <SummaryCard
          label="Unique Clicks"
          sublabel={`Last ${range} days`}
          value={uniqueClicks ?? undefined}
          icon={Users}
          tone="indigo"
          info="Based on browser identifier — may undercount across devices or after cache clearing."
        />
        <SummaryCard label="Active Links" value={summary?.active} icon={Power} tone="fuchsia" />
        <SummaryCard label="Clicks Today" value={clicksToday ?? undefined} icon={TrendingUp} tone="amber" />
      </div>

      <ClicksOverTimeCard
        variant="bar"
        title="Clicks Over Time"
        description="Daily click totals across all your links."
        headerActions={
          <>
            <ExportClicksButton
              links={links ? links.map((l) => ({ id: l.id, short_code: l.short_code, title: l.title, original_url: l.original_url })) : null}
              days={parseInt(range, 10)}
              totalClicksHint={summary?.totalClicks ?? null}
              filenamePrefix="lcinoly-analytics"
            />
            <Tabs
              value={chartBucket === "day" ? range : chartBucket}
              onValueChange={(v) => {
                if (v === "month" || v === "quarter" || v === "year") {
                  setChartBucket(v);
                } else {
                  setChartBucket("day");
                  setRange(v as Range);
                }
              }}
            >
              <TabsList>
                <TabsTrigger value="7">7d</TabsTrigger>
                <TabsTrigger value="14">14d</TabsTrigger>
                <TabsTrigger value="30">30d</TabsTrigger>
                <TabsTrigger value="90">90d</TabsTrigger>
                <TabsTrigger value="month">Month</TabsTrigger>
                <TabsTrigger value="quarter">Quarter</TabsTrigger>
                <TabsTrigger value="year">Year</TabsTrigger>
              </TabsList>
            </Tabs>
          </>
        }
        status={seriesError ? "error" : series === null ? "loading" : "ready"}
        onRetry={() => setSeriesReloadKey((k) => k + 1)}
        data={series}
        bucket={chartBucket}
        barKey="clicks"
        barName="Total clicks"
        uniqueBarKey="uniqueClicks"
        uniqueBarName="Unique clicks"
        emptyMessage={
          links && links.length === 0
            ? "Create your first short link and share it to see daily click activity here."
            : "No clicks in this range yet. Try a wider window or share your links to drive traffic."
        }
      />
      <LiveClickstream
        links={links ? links.map((l) => ({ id: l.id, short_code: l.short_code, title: l.title })) : null}
      />

      <MonthlyClicksChart linkIds={links ? links.map((l) => l.id) : null} />

      <AcquisitionChannelsChart
        linkIds={links ? links.map((l) => l.id) : null}
        days={parseInt(range, 10)}
        scopeLabel={`Last ${range} days`}
        activeChannel={channelFilter}
        onSegmentClick={(c) =>
          setChannelFilter((prev) => (prev === c ? null : c))
        }
      />

      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Recent Clicks</CardTitle>
              <CardDescription>
                {channelFilter
                  ? `10 most recent ${channelFilter} visits in the last ${range} days.`
                  : `The 10 most recent visits in the last ${range} days.`}
              </CardDescription>
            </div>
            {channelFilter ? (
              <button
                type="button"
                onClick={() => setChannelFilter(null)}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-muted"
              >
                <span
                  aria-hidden
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: ACQUISITION_CHANNEL_COLORS[channelFilter] }}
                />
                <span>{channelFilter}</span>
                <span className="text-muted-foreground">×</span>
                <span className="sr-only">Clear channel filter</span>
              </button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          <RecentClicksStats
            linkIds={links ? links.map((l) => l.id) : null}
            days={parseInt(range, 10)}
            channel={channelFilter}
          />
          {!recent ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {channelFilter
                ? `No ${channelFilter} clicks in this range.`
                : "No clicks yet."}
            </p>
          ) : (
            <ul className="divide-y">
              {recent.map((c) => {
                const l = linkById.get(c.link_id);
                return (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="text-muted-foreground">{relativeTime(c.clicked_at)}</span>
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
                      {l ? (
                        <RouterLink
                          to="/dashboard/links/$linkId"
                          params={{ linkId: l.id }}
                          className="truncate text-primary hover:underline"
                        >
                          {buildShortUrl(l.short_code, l.domain_id ? domainNameById.get(l.domain_id) ?? null : null)}
                        </RouterLink>
                      ) : null}
                      <span className="truncate max-w-[45%] text-right">
                        {c.referrer?.trim() ? (
                          <span title={c.referrer}>{c.referrer}</span>
                        ) : (
                          <span className="text-muted-foreground">Direct</span>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>




      <TopCountriesCard scope={scope} />
      <TopCitiesCard scope={scope} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DeviceBreakdownCard scope={scope} />
        <BrowserBreakdownCard scope={scope} />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <OSBreakdownCard scope={scope} />
        <TopLanguagesCard scope={scope} />
      </div>

      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle>Top Performing Links</CardTitle>
          <CardDescription>Your 5 most-clicked links.</CardDescription>
        </CardHeader>
        <CardContent>
          {!top5 ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : top5.length === 0 ? (
            <p className="text-sm text-muted-foreground">No links yet.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {top5.map((l, i) => (
                <li
                  key={l.id}
                  className="group flex items-center justify-between py-3 px-2 -mx-2 rounded-lg transition-colors hover:bg-muted/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary/25 to-primary-glow/15 text-xs font-bold text-primary">
                      {i + 1}
                    </span>
                    <RouterLink
                      to="/dashboard/links/$linkId"
                      params={{ linkId: l.id }}
                      className="truncate font-medium text-primary hover:underline"
                    >
                      {buildShortUrl(l.short_code, l.domain_id ? domainNameById.get(l.domain_id) ?? null : null)}
                    </RouterLink>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs tabular-nums text-muted-foreground">
                    <TrendingUp className="h-3 w-3 text-emerald-400" />
                    {l.click_count.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
    </TooltipProvider>
  );
}

const TONES: Record<string, { bg: string; text: string; ring: string; glow: string }> = {
  indigo: {
    bg: "bg-gradient-to-br from-primary/25 to-primary-glow/10",
    text: "text-primary",
    ring: "ring-primary/30",
    glow: "shadow-[0_20px_40px_-20px_var(--primary-glow)]",
  },
  emerald: {
    bg: "bg-gradient-to-br from-emerald-500/25 to-emerald-400/10",
    text: "text-emerald-300",
    ring: "ring-emerald-400/30",
    glow: "shadow-[0_20px_40px_-20px_rgb(16_185_129/0.6)]",
  },
  fuchsia: {
    bg: "bg-gradient-to-br from-fuchsia-500/25 to-pink-400/10",
    text: "text-fuchsia-300",
    ring: "ring-fuchsia-400/30",
    glow: "shadow-[0_20px_40px_-20px_rgb(217_70_239/0.6)]",
  },
  amber: {
    bg: "bg-gradient-to-br from-amber-500/25 to-orange-400/10",
    text: "text-amber-300",
    ring: "ring-amber-400/30",
    glow: "shadow-[0_20px_40px_-20px_rgb(245_158_11/0.6)]",
  },
};

function SummaryCard({
  label,
  sublabel,
  info,
  value,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  sublabel?: string;
  info?: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <div className={cn("group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-border", t.glow)}>
      <div
        aria-hidden
        className={cn("pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-30 blur-3xl transition-opacity duration-500 group-hover:opacity-60", t.bg)}
      />
      <div className={cn("relative flex h-11 w-11 items-center justify-center rounded-xl ring-1", t.bg, t.ring)}>
        <Icon className={cn("h-5 w-5", t.text)} />
      </div>
      <div className="relative mt-5">
        <div className="flex items-center gap-1.5">
          <p className="text-sm text-muted-foreground">{label}</p>
          {info && (
            <UITooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`About ${label}`}
                  className="text-muted-foreground/70 hover:text-foreground transition-colors"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[220px] text-xs">
                {info}
              </TooltipContent>
            </UITooltip>
          )}
        </div>
        {value === undefined ? (
          <Skeleton className="mt-2 h-8 w-16" />
        ) : (
          <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground">
            {value.toLocaleString()}
          </div>
        )}
        {sublabel && (
          <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground/80">
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );
}

