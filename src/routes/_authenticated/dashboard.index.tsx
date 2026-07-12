import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Copy, LineChart as LineChartIcon, Link2, MousePointerClick, Plus, Power } from "lucide-react";
import { toast } from "sonner";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { buildShortUrl } from "@/config/app";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  head: () => ({
    meta: [{ title: "Dashboard — Lcinoly" }],
  }),
  component: DashboardPage,
});

type LinkRow = {
  id: string;
  short_code: string;
  original_url: string;
  is_active: boolean;
  click_count: number;
  created_at: string;
};

function DashboardPage() {
  const { user } = useAuth();
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [range, setRange] = useState<"7" | "14" | "30">("14");
  const [series, setSeries] = useState<Array<Record<string, number | string>> | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, original_url, is_active, click_count, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        toast.error("Failed to load your links");
        setLinks([]);
      } else {
        setLinks(data ?? []);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const summary = useMemo(() => {
    if (!links) return null;
    return {
      total: links.length,
      totalClicks: links.reduce((s, l) => s + l.click_count, 0),
      active: links.filter((l) => l.is_active).length,
    };
  }, [links]);

  // Top 5 links by click_count — shown as individual series in the chart.
  const topLinks = useMemo(() => {
    if (!links) return null;
    return [...links].sort((a, b) => b.click_count - a.click_count).slice(0, 5);
  }, [links]);

  // Time series: clicks per day for top links + total across all links.
  useEffect(() => {
    if (!links || !topLinks) return;
    if (links.length === 0) {
      setSeries([]);
      return;
    }
    let cancelled = false;
    setSeries(null);
    const days = parseInt(range, 10);
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));

    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("link_id, clicked_at")
        .in("link_id", links.map((l) => l.id))
        .gte("clicked_at", since.toISOString())
        .limit(10000);
      if (cancelled) return;
      const topIds = new Set(topLinks.map((l) => l.id));
      const rows: Array<Record<string, number | string>> = [];
      const idx = new Map<string, number>();
      for (let i = 0; i < days; i++) {
        const d = new Date(since);
        d.setDate(since.getDate() + i);
        const key = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
        const fullDate = d.toLocaleDateString("en-GB", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        const row: Record<string, number | string> = { date: key, fullDate, Total: 0 };
        for (const l of topLinks) row[l.short_code] = 0;
        idx.set(key, rows.length);
        rows.push(row);
      }
      if (!error && data) {
        for (const c of data) {
          const d = new Date(c.clicked_at);
          d.setHours(0, 0, 0, 0);
          const key = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
          const i = idx.get(key);
          if (i === undefined) continue;
          const row = rows[i];
          row.Total = (row.Total as number) + 1;
          if (topIds.has(c.link_id)) {
            const sc = topLinks.find((l) => l.id === c.link_id)?.short_code;
            if (sc) row[sc] = (row[sc] as number) + 1;
          }
        }
      }
      setSeries(rows);
    })();
    return () => {
      cancelled = true;
    };
  }, [links, topLinks, range]);

  const recent = useMemo(() => (links ? links.slice(0, 6) : null), [links]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildShortUrl(code));
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            An overview of your short links and recent activity.
          </p>
        </div>
        <Button asChild size="lg" className="h-11 shadow-sm">
          <RouterLink to="/dashboard/create">
            <Plus className="mr-2 h-4 w-4" />
            New Link
          </RouterLink>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SummaryCard
          label="Total Links"
          value={summary?.total}
          icon={Link2}
          tone="primary"
        />
        <SummaryCard
          label="Total Clicks"
          value={summary?.totalClicks}
          icon={MousePointerClick}
          tone="emerald"
        />
        <SummaryCard
          label="Active Links"
          value={summary?.active}
          icon={Power}
          tone="violet"
        />
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <LineChartIcon className="h-5 w-5 text-primary" /> Clicks over time
            </CardTitle>
            <CardDescription>
              Daily click totals for all your links, plus your top 5 individually.
            </CardDescription>
          </div>
          <Tabs value={range} onValueChange={(v) => setRange(v as "7" | "14" | "30")}>
            <TabsList>
              <TabsTrigger value="7">7d</TabsTrigger>
              <TabsTrigger value="14">14d</TabsTrigger>
              <TabsTrigger value="30">30d</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {!series ? (
            <Skeleton className="h-[280px] w-full" />
          ) : series.length === 0 || !topLinks || topLinks.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No click data yet. Share a link to see activity here.
            </p>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" stroke="var(--color-border)" vertical={false} />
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
                    cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }}
                    content={<ClicksTooltip />}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="Total"
                    stroke="var(--color-primary)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  {topLinks.map((l, i) => (
                    <Line
                      key={l.id}
                      type="monotone"
                      dataKey={l.short_code}
                      stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                      strokeWidth={1.75}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>


      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-lg">Recent links</CardTitle>
            <CardDescription>Your most recently created short links.</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <RouterLink to="/dashboard/links">Manage all</RouterLink>
          </Button>
        </CardHeader>
        <CardContent>
          {recent === null ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/60 bg-muted/30 py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <Link2 className="h-6 w-6 text-primary" />
              </div>
              <p className="font-medium">No links yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first short link to get started.
              </p>
              <Button asChild size="sm" className="mt-4">
                <RouterLink to="/dashboard/create">
                  <Plus className="mr-2 h-4 w-4" />
                  New Link
                </RouterLink>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {recent.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={buildShortUrl(l.short_code)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {buildShortUrl(l.short_code)}
                    </a>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.original_url}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                      {l.click_count} clicks
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCopy(l.short_code)}
                      aria-label="Copy short link"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}


const SERIES_COLORS = ["#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"];

const TONES: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
};

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone?: keyof typeof TONES;
}) {
  return (
    <Card className="rounded-2xl border-border/60 shadow-sm">
      <CardContent className="p-6">
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-xl",
            TONES[tone],
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
        <div className="mt-5 flex items-end justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            {value === undefined ? (
              <Skeleton className="mt-2 h-8 w-20" />
            ) : (
              <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
                {value.toLocaleString()}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type TooltipPayloadItem = {
  dataKey?: string | number;
  name?: string | number;
  value?: number;
  color?: string;
  payload?: Record<string, number | string>;
};

function ClicksTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const fullDate = (payload[0]?.payload?.fullDate as string | undefined) ??
    (payload[0]?.payload?.date as string | undefined) ??
    "";
  // Sort so highest counts appear first; keep Total pinned at the top.
  const items = [...payload].sort((a, b) => {
    if (a.dataKey === "Total") return -1;
    if (b.dataKey === "Total") return 1;
    return (b.value ?? 0) - (a.value ?? 0);
  });
  return (
    <div className="rounded-lg border border-border/70 bg-background/95 px-3 py-2 text-xs shadow-md backdrop-blur">
      <div className="mb-1.5 font-medium text-foreground">{fullDate}</div>
      <ul className="space-y-1">
        {items.map((it) => (
          <li
            key={String(it.dataKey)}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: it.color }}
              />
              <span
                className={
                  it.dataKey === "Total" ? "font-medium text-foreground" : ""
                }
              >
                {String(it.name ?? it.dataKey)}
              </span>
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {(it.value ?? 0).toLocaleString()}
              <span className="ml-1 font-normal text-muted-foreground">
                {(it.value ?? 0) === 1 ? "click" : "clicks"}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
