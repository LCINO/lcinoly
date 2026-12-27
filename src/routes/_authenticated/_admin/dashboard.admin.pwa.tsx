import { StatCard, type StatTone } from "@/components/StatCard";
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

// Chart series colors, from the shared theme tokens.
const EVENT_COLOR: Record<PwaEvent, string> = {
  prompt_shown: "var(--chart-1)",
  prompt_accepted: "var(--chart-2)",
  prompt_dismissed: "var(--destructive)",
  installed: "var(--chart-3)",
  ios_instructions_shown: "var(--chart-4)",
};

const EVENT_ICON: Record<PwaEvent, React.ComponentType<{ className?: string }>> = {
  prompt_shown: BellRing,
  prompt_accepted: CheckCircle2,
  prompt_dismissed: XCircle,
  installed: Download,
  ios_instructions_shown: Smartphone,
};

const EVENT_TONE: Record<PwaEvent, StatTone> = {
  prompt_shown: "coral",
  prompt_accepted: "pine",
  prompt_dismissed: "danger",
  installed: "plum",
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            <Sparkles className="h-6 w-6 text-primary" />
            PWA analytics
          </h1>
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
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Export CSV
          </Button>
        </div>
      </div>

      {isError ? (
        <Card className="premium-card">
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
      <Card className="premium-card">
        <CardHeader>
          <CardTitle>Funnel</CardTitle>
          <CardDescription>
            Conversion of install prompts to installs (last {days}d).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Accepted / shown"
            value={pct(accepted, shown)}
            sub={`${accepted} / ${shown}`}
            icon={CheckCircle2}
            tone="pine"
          />
          <StatCard
            label="Dismissed / shown"
            value={pct(dismissed, shown)}
            sub={`${dismissed} / ${shown}`}
            icon={XCircle}
            tone="danger"
          />
          <StatCard
            label="Installed / shown"
            value={pct(installed, shown)}
            sub={`${installed} / ${shown}`}
            icon={Download}
            tone="plum"
          />
        </CardContent>
      </Card>

      {/* Return rates */}
      <Card className="premium-card">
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
                <StatCard
                  key={r.window_days}
                  label={`${r.window_days}-day return`}
                  value={`${Number(r.rate).toFixed(1)}%`}
                  sub={`${r.returned_users} / ${r.installed_users} installed`}
                  icon={TrendingUp}
                  tone="coral"
                />
              ))}
        </CardContent>
      </Card>

      {/* Time series */}
      <Card className="premium-card">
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
