import { chartTooltipContentStyle, chartTooltipLabelStyle, chartTooltipItemStyle, chartTooltipCursor, chartGridProps } from "@/components/chart-tooltip-style";
import { BarGradient, barVisualProps, useBarGradientId } from "@/components/chart-bar";
import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Info, Link2, MousePointerClick, Power, TrendingUp, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { MonthlyClicksChart } from "@/components/MonthlyClicksChart";
import {
  BrowserBreakdownCard,
  DeviceBreakdownCard,
  OSBreakdownCard,
  TopCountriesCard,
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

function AnalyticsPage() {
  const { user } = useAuth();
  const [links, setLinks] = useState<LinkLite[] | null>(null);
  const [range, setRange] = useState<Range>("7");
  const [series, setSeries] = useState<{ date: string; clicks: number }[] | null>(null);
  const [clicksToday, setClicksToday] = useState<number | null>(null);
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

  // Time series
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) {
      setSeries([]);
      return;
    }
    let cancelled = false;
    setSeries(null);
    const days = parseInt(range, 10);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));

    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("clicked_at")
        .in("link_id", links.map((l) => l.id))
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: true })
        .limit(10000);
      if (cancelled) return;
      const buckets = new Map<string, number>();
      for (let i = 0; i < days; i++) {
        const d = new Date(since);
        d.setDate(since.getDate() + i);
        buckets.set(fmtDay(d), 0);
      }
      if (!error && data) {
        for (const row of data) {
          const key = fmtDay(startOfDay(new Date(row.clicked_at)));
          if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
        }
      }
      setSeries(Array.from(buckets, ([date, clicks]) => ({ date, clicks })));
    })();
    return () => {
      cancelled = true;
    };
  }, [links, range]);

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
  const clicksOverTimeGradientId = useBarGradientId("clicks-over-time");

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

      <Card className="premium-card bg-card border-0">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
                <BarChart3 className="h-4 w-4" />
              </span>
              Clicks Over Time
            </CardTitle>
            <CardDescription>Daily click totals across all your links.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <ExportClicksButton
              links={links ? links.map((l) => ({ id: l.id, short_code: l.short_code, title: l.title, original_url: l.original_url })) : null}
              days={parseInt(range, 10)}
              totalClicksHint={summary?.totalClicks ?? null}
              filenamePrefix="lcinoly-analytics"
            />
            <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
              <TabsList>
                <TabsTrigger value="7">7 days</TabsTrigger>
                <TabsTrigger value="14">14 days</TabsTrigger>
                <TabsTrigger value="30">30 days</TabsTrigger>
                <TabsTrigger value="90">90 days</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {!series ? (
            <Skeleton className="h-[280px] w-full" />
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="clicksOverTimeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-primary-glow)" stopOpacity={0.95} />
                      <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.65} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis
                    dataKey="date"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "var(--color-muted-foreground)" }}
                  />
                  <YAxis
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tick={{ fill: "var(--color-muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={chartTooltipCursor}
                    contentStyle={chartTooltipContentStyle}
                    labelStyle={chartTooltipLabelStyle}
                    itemStyle={chartTooltipItemStyle}
                  />
                  <Bar
                    dataKey="clicks"
                    name="Clicks"
                    fill="url(#clicksOverTimeFill)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
      <LiveClickstream
        links={links ? links.map((l) => ({ id: l.id, short_code: l.short_code, title: l.title })) : null}
      />

      <MonthlyClicksChart linkIds={links ? links.map((l) => l.id) : null} />


      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DeviceBreakdownCard scope={scope} />
        <TopCountriesCard scope={scope} />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <BrowserBreakdownCard scope={scope} />
        <OSBreakdownCard scope={scope} />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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

