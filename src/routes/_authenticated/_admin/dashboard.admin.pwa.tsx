import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BellRing,
  CheckCircle2,
  Download,
  Loader2,
  Smartphone,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  chartTooltipContentStyle,
  chartTooltipLabelStyle,
  chartTooltipItemStyle,
  chartTooltipCursor,
  chartGridProps,
} from "@/components/chart-tooltip-style";
import { getPwaAnalytics, exportPwaEventsCsv, type PwaEvent } from "@/lib/pwa.functions";

export const Route = createFileRoute("/_authenticated/_admin/dashboard/admin/pwa")({
  head: () => ({ meta: [{ title: "PWA analytics — Admin" }] }),
  component: PwaAnalyticsPage,
});

const EVENT_LABEL: Record<PwaEvent, string> = {
  prompt_shown: "Prompt shown",
  prompt_accepted: "Accepted",
  prompt_dismissed: "Dismissed",
  installed: "Installed",
  ios_instructions_shown: "iOS instructions",
};

// Chart series colors — reuse the app's Midnight Indigo palette and the
// same semantic accents used elsewhere (emerald = success/active,
// destructive-red = dismissed/error, amber = attention, fuchsia = installs).
const EVENT_COLOR: Record<PwaEvent, string> = {
  prompt_shown: "var(--primary)",
  prompt_accepted: "rgb(16 185 129)", // emerald-500, matches analytics "active"/success
  prompt_dismissed: "var(--destructive)",
  installed: "rgb(217 70 239)", // fuchsia-500, matches Active Links tone
  ios_instructions_shown: "rgb(245 158 11)", // amber-500, matches Clicks Today tone
};

const EVENT_ICON: Record<PwaEvent, React.ComponentType<{ className?: string }>> = {
  prompt_shown: BellRing,
  prompt_accepted: CheckCircle2,
  prompt_dismissed: XCircle,
  installed: Download,
  ios_instructions_shown: Smartphone,
};

const EVENT_TONE: Record<PwaEvent, keyof typeof TONES> = {
  prompt_shown: "indigo",
  prompt_accepted: "emerald",
  prompt_dismissed: "rose",
  installed: "fuchsia",
  ios_instructions_shown: "amber",
};

const EVENT_ORDER: PwaEvent[] = [
  "prompt_shown",
  "prompt_accepted",
  "prompt_dismissed",
  "installed",
  "ios_instructions_shown",
];

function pct(n: number, d: number) {
  if (!d) return "0%";
  return `${((n / d) * 100).toFixed(1)}%`;
}

function PwaAnalyticsPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const fetchAnalytics = useServerFn(getPwaAnalytics);
  const exportCsv = useServerFn(exportPwaEventsCsv);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["pwa-analytics", days],
    queryFn: () => fetchAnalytics({ data: { days } }),
  });

  const totals = useMemo(() => {
    const map = new Map<PwaEvent, number>();
    for (const e of EVENT_ORDER) map.set(e, 0);
    for (const row of data?.counts ?? []) map.set(row.event, Number(row.count));
    return map;
  }, [data]);

  const daily = useMemo(() => {
    const byDay = new Map<string, Record<string, number | string>>();
    for (const row of data?.daily ?? []) {
      const key = row.day;
      if (!byDay.has(key)) byDay.set(key, { day: key });
      const rec = byDay.get(key)!;
      rec[row.event] = Number(row.count);
    }
    return Array.from(byDay.values()).sort((a, b) => String(a.day).localeCompare(String(b.day)));
  }, [data]);

  const shown = totals.get("prompt_shown") ?? 0;
  const accepted = totals.get("prompt_accepted") ?? 0;
  const dismissed = totals.get("prompt_dismissed") ?? 0;
  const installed = totals.get("installed") ?? 0;

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await exportCsv({ data: { days: 90 } });
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pwa-install-events-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${res.rowCount.toLocaleString()} events`);
    } catch (err) {
      toast.error("Export failed", { description: (err as Error).message });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
            <Sparkles className="h-6 w-6 text-primary" />
            <span className="gradient-text">PWA analytics</span>
          </h2>
          <p className="text-sm text-muted-foreground">
            Install prompt funnel, engagement, and return rates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={String(days)} onValueChange={(v) => setDays(Number(v) as 7 | 30 | 90)}>
            <TabsList>
              <TabsTrigger value="7">7d</TabsTrigger>
              <TabsTrigger value="30">30d</TabsTrigger>
              <TabsTrigger value="90">90d</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
            {exporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export CSV
          </Button>
        </div>
      </div>

      {isError ? (
        <Card className="premium-card bg-card border-0">
          <CardContent className="p-6 text-sm text-destructive">
            Failed to load analytics.
          </CardContent>
        </Card>
      ) : null}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {EVENT_ORDER.map((e) => (
          <StatCard
            key={e}
            label={EVENT_LABEL[e]}
            value={isLoading ? undefined : totals.get(e) ?? 0}
            icon={EVENT_ICON[e]}
            tone={EVENT_TONE[e]}
          />
        ))}
      </div>

      {/* Funnel */}
      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle>Funnel</CardTitle>
          <CardDescription>
            Conversion of install prompts to installs (last {days}d).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <FunnelStat
            label="Accepted / shown"
            value={pct(accepted, shown)}
            sub={`${accepted} / ${shown}`}
            icon={CheckCircle2}
            tone="emerald"
          />
          <FunnelStat
            label="Dismissed / shown"
            value={pct(dismissed, shown)}
            sub={`${dismissed} / ${shown}`}
            icon={XCircle}
            tone="rose"
          />
          <FunnelStat
            label="Installed / shown"
            value={pct(installed, shown)}
            sub={`${installed} / ${shown}`}
            icon={Download}
            tone="fuchsia"
          />
        </CardContent>
      </Card>

      {/* Return rates */}
      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle>Return rate after install</CardTitle>
          <CardDescription>
            Share of installed users who returned within N days (all time).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {isLoading
            ? [1, 7, 30].map((d) => (
                <div key={d} className="rounded-2xl border border-border bg-card p-6">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-3 h-8 w-16" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </div>
              ))
            : (data?.returnRates ?? []).map((r) => (
                <FunnelStat
                  key={r.window_days}
                  label={`${r.window_days}-day return`}
                  value={`${Number(r.rate).toFixed(1)}%`}
                  sub={`${r.returned_users} / ${r.installed_users} installed`}
                  icon={TrendingUp}
                  tone="indigo"
                />
              ))}
        </CardContent>
      </Card>

      {/* Time series */}
      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle>Events over time</CardTitle>
          <CardDescription>Daily counts per event type.</CardDescription>
        </CardHeader>
        <CardContent className="h-80">
          {isLoading ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}>
                <CartesianGrid {...chartGridProps} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  stroke="var(--color-muted-foreground)"
                  strokeOpacity={0.3}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
                  stroke="var(--color-muted-foreground)"
                  strokeOpacity={0.3}
                />
                <Tooltip
                  contentStyle={chartTooltipContentStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={chartTooltipCursor}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12, color: "var(--color-muted-foreground)" }}
                />
                {EVENT_ORDER.map((e) => (
                  <Bar
                    key={e}
                    dataKey={e}
                    name={EVENT_LABEL[e]}
                    stackId="a"
                    fill={EVENT_COLOR[e]}
                    radius={[2, 2, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Shared tone palette — mirrors src/routes/_authenticated/dashboard.analytics.tsx
const TONES: Record<
  string,
  { bg: string; text: string; ring: string; glow: string }
> = {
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
  rose: {
    bg: "bg-gradient-to-br from-rose-500/25 to-red-400/10",
    text: "text-rose-300",
    ring: "ring-rose-400/30",
    glow: "shadow-[0_20px_40px_-20px_rgb(244_63_94/0.6)]",
  },
};

function StatCard({
  label,
  value,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-border",
        t.glow,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-30 blur-3xl transition-opacity duration-500 group-hover:opacity-60",
          t.bg,
        )}
      />
      <div
        className={cn(
          "relative flex h-11 w-11 items-center justify-center rounded-xl ring-1",
          t.bg,
          t.ring,
        )}
      >
        <Icon className={cn("h-5 w-5", t.text)} />
      </div>
      <div className="relative mt-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        {value === undefined ? (
          <Skeleton className="mt-2 h-8 w-16" />
        ) : (
          <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground">
            {value.toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );
}

function FunnelStat({
  label,
  value,
  sub,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: keyof typeof TONES;
}) {
  const t = TONES[tone];
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1",
        t.glow,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-30 blur-3xl transition-opacity duration-500 group-hover:opacity-60",
          t.bg,
        )}
      />
      <div
        className={cn(
          "relative flex h-11 w-11 items-center justify-center rounded-xl ring-1",
          t.bg,
          t.ring,
        )}
      >
        <Icon className={cn("h-5 w-5", t.text)} />
      </div>
      <div className="relative mt-5">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground">
          {value}
        </div>
        <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground/80">
          {sub}
        </p>
      </div>
    </div>
  );
}
