import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Copy,
  LineChart as LineChartIcon,
  Link2,
  MousePointerClick,
  Plus,
  Power,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { chartGridProps } from "@/components/chart-tooltip-style";
import {
  Area,
  AreaChart,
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
import { MonthlyClicksChart } from "@/components/MonthlyClicksChart";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { useCustomDomains } from "@/hooks/use-custom-domains";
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
  domain_id: string | null;
};

function DashboardPage() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const displayName = profile?.display_name?.trim() || user?.email?.split("@")[0] || "friend";
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [range, setRange] = useState<"7" | "14" | "30">("14");
  const [series, setSeries] = useState<Array<Record<string, number | string>> | null>(null);
  const { domains } = useCustomDomains();
  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.domain);
    return m;
  }, [domains]);
  const resolveDomain = (id: string | null) =>
    id ? domainNameById.get(id) ?? null : null;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, original_url, is_active, click_count, created_at, domain_id")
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

  const topLinks = useMemo(() => {
    if (!links) return null;
    return [...links].sort((a, b) => b.click_count - a.click_count).slice(0, 5);
  }, [links]);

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

  const handleCopy = async (code: string, domainId: string | null) => {
    try {
      await navigator.clipboard.writeText(
        buildShortUrl(code, resolveDomain(domainId)),
      );
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/25 via-primary/10 to-transparent p-6 sm:p-8 shadow-[0_30px_60px_-30px_var(--primary-glow)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ backgroundImage: "var(--gradient-mesh)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full opacity-40 blur-3xl"
          style={{ background: "var(--gradient-primary)" }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] font-medium text-foreground/80 backdrop-blur">
              <Sparkles className="h-3 w-3" /> Premium Dashboard
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Welcome back,{" "}
              <span className="gradient-text">
                {displayName}
              </span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              An elevated overview of your short links, engagement and growth trajectory.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              asChild
              size="lg"
              className="h-11 gap-2 bg-gradient-to-r from-primary to-primary-glow text-white shadow-[0_10px_30px_-10px_var(--primary-glow)] hover:shadow-[0_16px_40px_-10px_var(--primary-glow)] hover:-translate-y-0.5 transition-all"
            >
              <RouterLink to="/dashboard/create">
                <Plus className="h-4 w-4" />
                New Link
              </RouterLink>
            </Button>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <SummaryCard
          label="Total Links"
          value={summary?.total}
          icon={Link2}
          tone="indigo"
          trend="+12%"
        />
        <SummaryCard
          label="Total Clicks"
          value={summary?.totalClicks}
          icon={MousePointerClick}
          tone="emerald"
          trend="+24%"
        />
        <SummaryCard
          label="Active Links"
          value={summary?.active}
          icon={Power}
          tone="fuchsia"
          trend="+4%"
        />
      </div>

      {/* Chart + Pro card */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2 premium-card overflow-hidden bg-card border-0">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
                  <LineChartIcon className="h-4 w-4" />
                </span>
                Clicks over time
              </CardTitle>
              <CardDescription>
                Daily totals plus your top 5 individual links.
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
              <Skeleton className="h-[300px] w-full" />
            ) : series.length === 0 || !topLinks || topLinks.length === 0 ? (
              <div className="flex h-[300px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/40">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/30 to-primary-glow/20">
                  <LineChartIcon className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No click data yet. Share a link to see activity here.
                </p>
              </div>
            ) : (
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="totalStroke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="var(--color-primary)" />
                        <stop offset="100%" stopColor="var(--color-primary-glow)" />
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
                      cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }}
                      content={<ClicksTooltip />}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="Total"
                      stroke="url(#totalStroke)"
                      strokeWidth={3}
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

        {/* Pro upgrade highlight */}
        <ProUpsell />
      </div>

      {/* Monthly clicks */}
      <MonthlyClicksChart linkIds={links ? links.map((l) => l.id) : null} />

      {/* Recent links */}
      <Card className="premium-card bg-card border-0">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-lg">Recent links</CardTitle>
            <CardDescription>Your most recently created short links.</CardDescription>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-border bg-muted/60 hover:bg-muted"
          >
            <RouterLink to="/dashboard/links">
              Manage all
              <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
            </RouterLink>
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
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/30 to-primary-glow/20">
                <Link2 className="h-6 w-6 text-primary" />
              </div>
              <p className="font-medium">No links yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first short link to get started.
              </p>
              <Button
                asChild
                size="sm"
                className="mt-4 bg-gradient-to-r from-primary to-primary-glow text-white"
              >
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
                  className="group flex items-center justify-between gap-3 py-3.5 px-2 rounded-lg -mx-2 transition-colors hover:bg-muted/60"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={buildShortUrl(l.short_code, resolveDomain(l.domain_id))}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 font-medium text-primary hover:underline"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/15 group-hover:bg-primary/25 transition-colors">
                        <Link2 className="h-3 w-3" />
                      </span>
                      {buildShortUrl(l.short_code, resolveDomain(l.domain_id))}
                    </a>
                    <p className="mt-1 truncate text-xs text-muted-foreground pl-8">
                      {l.original_url}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="hidden items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11px] tabular-nums text-muted-foreground sm:inline-flex">
                      <TrendingUp className="h-3 w-3 text-emerald-400" />
                      {l.click_count.toLocaleString()}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleCopy(l.short_code, l.domain_id)}
                      aria-label="Copy short link"
                      className="opacity-70 group-hover:opacity-100 transition-opacity"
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

function ProUpsell() {
  const bullets = [
    "Unlimited short links",
    "Advanced analytics & UTM",
    "Custom domains",
    "Priority support",
  ];
  const spark = [
    { d: 6 }, { d: 10 }, { d: 8 }, { d: 14 }, { d: 12 }, { d: 20 }, { d: 18 }, { d: 26 },
  ];
  return (
    <Card className="relative overflow-hidden border-border bg-gradient-to-br from-primary/30 via-primary/10 to-transparent shadow-[0_30px_60px_-30px_var(--primary-glow)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 -right-10 h-48 w-48 rounded-full opacity-50 blur-3xl"
        style={{ background: "var(--gradient-primary)" }}
      />
      <CardHeader className="relative">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-glow text-white shadow-inner">
            <Sparkles className="h-4 w-4" />
          </span>
          <CardTitle className="text-lg text-foreground">Go Pro</CardTitle>
        </div>
        <CardDescription className="text-muted-foreground">
          Unlock the full power of Lcinoly.
        </CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="h-16 -mx-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark} margin={{ top: 2, right: 4, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="proSpark" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary-glow)" stopOpacity={0.6} />
                  <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="d"
                stroke="var(--color-primary-glow)"
                strokeWidth={2}
                fill="url(#proSpark)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <ul className="space-y-2 text-sm text-foreground/80">
          {bullets.map((b) => (
            <li key={b} className="flex items-center gap-2">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-glow text-[9px] text-white">
                ✓
              </span>
              {b}
            </li>
          ))}
        </ul>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-foreground">$12</span>
          <span className="text-sm text-muted-foreground">/ month</span>
        </div>
        <Button
          asChild
          className="w-full bg-gradient-to-r from-primary to-primary-glow text-primary-foreground font-semibold hover:-translate-y-0.5 transition-all shadow-lg"
        >
          <RouterLink to="/dashboard/settings">
            <Sparkles className="mr-1.5 h-4 w-4" />
            Upgrade to Pro
          </RouterLink>
        </Button>
      </CardContent>
    </Card>
  );
}

const SERIES_COLORS = ["#a78bfa", "#22d3ee", "#34d399", "#fbbf24", "#f472b6"];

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
};

function SummaryCard({
  label,
  value,
  icon: Icon,
  tone = "indigo",
  trend,
}: {
  label: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  tone?: keyof typeof TONES;
  trend?: string;
}) {
  const t = TONES[tone];
  return (
    <div className={cn("group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-border", t.glow)}>
      <div
        aria-hidden
        className={cn("pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full opacity-30 blur-3xl transition-opacity duration-500 group-hover:opacity-60", t.bg)}
      />
      <div className="relative flex items-start justify-between">
        <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl ring-1", t.bg, t.ring)}>
          <Icon className={cn("h-5 w-5", t.text)} />
        </div>
        {trend && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            <TrendingUp className="h-3 w-3" />
            {trend}
          </span>
        )}
      </div>
      <div className="relative mt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        {value === undefined ? (
          <Skeleton className="mt-2 h-9 w-24" />
        ) : (
          <div className="mt-1 text-4xl font-bold tabular-nums tracking-tight text-foreground">
            {value.toLocaleString()}
          </div>
        )}
      </div>
    </div>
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
  const items = [...payload].sort((a, b) => {
    if (a.dataKey === "Total") return -1;
    if (b.dataKey === "Total") return 1;
    return (b.value ?? 0) - (a.value ?? 0);
  });
  return (
    <div className="rounded-xl border border-border bg-background/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-xl">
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
