import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BarChart3, Link2, MousePointerClick, Power, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { buildShortUrl } from "@/config/app";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/dashboard/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Lcinoly" }] }),
  component: AnalyticsPage,
});

type Range = "7" | "30" | "90";

type LinkLite = {
  id: string;
  short_code: string;
  click_count: number;
  is_active: boolean;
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

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, click_count, is_active")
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Analytics</h2>
          <p className="text-sm text-muted-foreground">Overview of your link performance.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
        <SummaryCard
          label="Clicks Today"
          value={clicksToday ?? undefined}
          icon={TrendingUp}
          tone="amber"
        />
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" /> Clicks Over Time
            </CardTitle>
            <CardDescription>Daily click totals across all your links.</CardDescription>
          </div>
          <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
            <TabsList>
              <TabsTrigger value="7">7 days</TabsTrigger>
              <TabsTrigger value="30">30 days</TabsTrigger>
              <TabsTrigger value="90">90 days</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {!series ? (
            <Skeleton className="h-[280px] w-full" />
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="clicksFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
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
                    contentStyle={{
                      background: "var(--color-background)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 8,
                      fontSize: 12,
                      boxShadow: "0 4px 12px rgb(0 0 0 / 0.05)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="clicks"
                    stroke="var(--color-primary)"
                    strokeWidth={2}
                    fill="url(#clicksFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>


      <Card className="rounded-xl border-border/60 shadow-sm">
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
            <ul className="divide-y">
              {top5.map((l, i) => (
                <li key={l.id} className="flex items-center justify-between py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-sm text-muted-foreground w-4">{i + 1}.</span>
                    <RouterLink
                      to="/dashboard/links/$linkId"
                      params={{ linkId: l.id }}
                      className="truncate font-medium text-primary hover:underline"
                    >
                      {buildShortUrl(l.short_code)}
                    </RouterLink>
                  </div>
                  <span className="text-sm tabular-nums">{l.click_count} clicks</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

const TONES: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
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
        <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl", TONES[tone])}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="mt-5">
          <p className="text-sm text-muted-foreground">{label}</p>
          {value === undefined ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
              {value.toLocaleString()}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

