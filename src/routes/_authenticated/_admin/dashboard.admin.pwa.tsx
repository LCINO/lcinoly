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
import { Download, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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

const EVENT_COLOR: Record<PwaEvent, string> = {
  prompt_shown: "oklch(0.72 0.16 265)",
  prompt_accepted: "oklch(0.72 0.2 155)",
  prompt_dismissed: "oklch(0.7 0.2 22)",
  installed: "oklch(0.68 0.22 285)",
  ios_instructions_shown: "oklch(0.75 0.19 65)",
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
    // pivot: [{ day, prompt_shown, prompt_accepted, ... }]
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
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Sparkles className="h-5 w-5 text-primary" />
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
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export CSV
          </Button>
        </div>
      </div>

      {isError ? (
        <Card>
          <CardContent className="p-6 text-sm text-destructive">
            Failed to load analytics.
          </CardContent>
        </Card>
      ) : null}

      {/* Counts */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {EVENT_ORDER.map((e) => (
          <Card key={e}>
            <CardHeader className="pb-2">
              <CardDescription>{EVENT_LABEL[e]}</CardDescription>
              <CardTitle className="text-3xl">
                {isLoading ? <Skeleton className="h-8 w-16" /> : totals.get(e) ?? 0}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Funnel */}
      <Card>
        <CardHeader>
          <CardTitle>Funnel</CardTitle>
          <CardDescription>Conversion of install prompts to installs (last {days}d).</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <FunnelStat label="Accepted / shown" value={pct(accepted, shown)} sub={`${accepted} / ${shown}`} />
          <FunnelStat
            label="Dismissed / shown"
            value={pct(dismissed, shown)}
            sub={`${dismissed} / ${shown}`}
          />
          <FunnelStat label="Installed / shown" value={pct(installed, shown)} sub={`${installed} / ${shown}`} />
        </CardContent>
      </Card>

      {/* Return rates */}
      <Card>
        <CardHeader>
          <CardTitle>Return rate after install</CardTitle>
          <CardDescription>
            Share of installed users who returned within N days (all time).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {(data?.returnRates ?? []).map((r) => (
            <FunnelStat
              key={r.window_days}
              label={`${r.window_days}-day return`}
              value={`${Number(r.rate).toFixed(1)}%`}
              sub={`${r.returned_users} / ${r.installed_users} installed`}
            />
          ))}
          {isLoading
            ? [1, 7, 30].map((d) => (
                <div key={d} className="rounded-lg border p-4">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-8 w-16" />
                </div>
              ))
            : null}
        </CardContent>
      </Card>

      {/* Time series */}
      <Card>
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
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={chartTooltipContentStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={chartTooltipCursor}
                />
                <Legend />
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

function FunnelStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}
