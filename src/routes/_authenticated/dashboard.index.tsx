import { createFileRoute, Link as RouterLink, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Copy,
  Link2,
  MousePointerClick,
  Plus,
  Power,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { ClicksOverTimeCard, type ClicksSeriesRow } from "@/components/ClicksOverTimeCard";
import { bucketClicks, bucketSince, type ClicksBucket } from "@/lib/clicks-bucketing";
import { supabase } from "@/integrations/supabase/client";
import { MonthlyClicksChart } from "@/components/MonthlyClicksChart";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { useCustomDomains } from "@/hooks/use-custom-domains";
import { buildShortUrl } from "@/config/app";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  head: () => ({
    meta: [{ title: "Home — Lcinoly" }],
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
  const displayName = profile?.display_name?.trim() || user?.email?.split("@")[0] || "there";
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [range, setRange] = useState<"7" | "14" | "30">("14");
  const [chartBucket, setChartBucket] = useState<ClicksBucket>("day");
  const [series, setSeries] = useState<Array<ClicksSeriesRow> | null>(null);
  const { domains } = useCustomDomains();
  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.domain);
    return m;
  }, [domains]);
  const resolveDomain = (id: string | null) => (id ? (domainNameById.get(id) ?? null) : null);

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

  const [seriesError, setSeriesError] = useState(false);
  const [seriesReloadKey, setSeriesReloadKey] = useState(0);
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
        .in(
          "link_id",
          links.map((l) => l.id),
        )
        .gte("clicked_at", since.toISOString())
        .limit(limit);
      if (cancelled) return;
      if (error) {
        setSeriesError(true);
        setSeries([]);
        return;
      }
      const bucketed = bucketClicks(data ?? [], chartBucket, days);
      // The dashboard card uses `barKey="Total"`, so mirror `clicks` into
      // a `Total` field while keeping `uniqueClicks` for the tooltip.
      setSeries(
        bucketed.map((r) => ({
          date: r.date,
          fullDate: r.fullDate,
          Total: r.clicks,
          uniqueClicks: r.uniqueClicks,
        })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [links, range, chartBucket, seriesReloadKey]);

  // Real week-over-week change, counted on the server.
  const [week, setWeek] = useState<{ current: number; previous: number } | null>(null);
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) {
      setWeek({ current: 0, previous: 0 });
      return;
    }
    let cancelled = false;
    const ids = links.map((l) => l.id);
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const count = (from: number, to: number) =>
      supabase
        .from("clicks")
        .select("id", { count: "exact", head: true })
        .in("link_id", ids)
        .gte("clicked_at", new Date(from).toISOString())
        .lt("clicked_at", new Date(to).toISOString());
    void Promise.all([count(now - 7 * day, now), count(now - 14 * day, now - 7 * day)]).then(
      ([current, previous]) => {
        if (cancelled || current.error || previous.error) return;
        setWeek({ current: current.count ?? 0, previous: previous.count ?? 0 });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [links]);

  const top = useMemo(
    () =>
      links
        ? [...links]
            .filter((l) => l.click_count > 0)
            .sort((a, b) => b.click_count - a.click_count)
            .slice(0, 6)
        : null,
    [links],
  );
  const linkIds = useMemo(() => (links ? links.map((l) => l.id) : null), [links]);

  const recent = useMemo(() => (links ? links.slice(0, 6) : null), [links]);

  const handleCopy = async (code: string, domainId: string | null) => {
    try {
      await navigator.clipboard.writeText(buildShortUrl(code, resolveDomain(domainId)));
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,30rem)] lg:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            Hello, {displayName}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Paste an address to shorten it, or see how your links are doing.
          </p>
        </div>
        <QuickCreate />
      </div>

      {/* Key numbers: one strip, so they read as one sentence. */}
      <dl className="premium-card grid grid-cols-2 overflow-hidden lg:grid-cols-4">
        <Stat label="Clicks, last 7 days" value={week?.current} icon={TrendingUp} accent>
          {week && <WeekChange {...week} />}
        </Stat>
        <Stat label="All clicks" value={summary?.totalClicks} icon={MousePointerClick} />
        <Stat label="Links" value={summary?.total} icon={Link2} />
        <Stat label="Active links" value={summary?.active} icon={Power}>
          {summary && summary.total > summary.active && (
            <span className="text-xs text-muted-foreground">
              {(summary.total - summary.active).toLocaleString()} paused
            </span>
          )}
        </Stat>
      </dl>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <ClicksOverTimeCard
            variant="bar"
            title="Clicks over time"
            description="All your links together."
            headerActions={
              <Tabs
                value={chartBucket === "day" ? range : chartBucket}
                onValueChange={(v) => {
                  if (v === "month" || v === "quarter" || v === "year") {
                    setChartBucket(v);
                  } else {
                    setChartBucket("day");
                    setRange(v as "7" | "14" | "30");
                  }
                }}
              >
                <TabsList>
                  <TabsTrigger value="7">7d</TabsTrigger>
                  <TabsTrigger value="14">14d</TabsTrigger>
                  <TabsTrigger value="30">30d</TabsTrigger>
                  <TabsTrigger value="month">Month</TabsTrigger>
                  <TabsTrigger value="quarter">Quarter</TabsTrigger>
                  <TabsTrigger value="year">Year</TabsTrigger>
                </TabsList>
              </Tabs>
            }
            status={seriesError ? "error" : series === null ? "loading" : "ready"}
            onRetry={() => setSeriesReloadKey((k) => k + 1)}
            data={series}
            bucket={chartBucket}
            emptyMessage="No clicks yet. Share a link and its activity shows up here."
            barKey="Total"
            barName="Total clicks"
            uniqueBarKey="uniqueClicks"
            uniqueBarName="Unique clicks"
          />
        </div>
        <TopLinks links={top} />
      </div>

      <MonthlyClicksChart linkIds={linkIds} />

      <section className="premium-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <h2 className="font-semibold tracking-tight">Recent links</h2>
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <RouterLink to="/dashboard/links">
              All links <ArrowRight />
            </RouterLink>
          </Button>
        </div>
        {recent === null ? (
          <div className="space-y-3 px-5 pb-5 sm:px-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="border-t border-border px-6 py-12 text-center">
            <p className="font-medium">No links yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Your first short link takes about ten seconds.
            </p>
            <Button asChild className="mt-4">
              <RouterLink to="/dashboard/create">
                <Plus /> New link
              </RouterLink>
            </Button>
          </div>
        ) : (
          <ul className="border-t border-border">
            {recent.map((l) => {
              const shortUrl = buildShortUrl(l.short_code, resolveDomain(l.domain_id));
              return (
                <li
                  key={l.id}
                  className="group flex items-center gap-3 border-b border-border px-5 py-3 transition-colors last:border-b-0 hover:bg-muted/50 sm:px-6"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      l.is_active ? "bg-success" : "bg-muted-foreground/40",
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <RouterLink
                      to="/dashboard/links/$linkId"
                      params={{ linkId: l.id }}
                      className="block truncate font-mono text-sm font-medium hover:text-primary"
                    >
                      {shortUrl.replace(/^https?:\/\//, "")}
                    </RouterLink>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {l.original_url.replace(/^https?:\/\//, "")}
                    </p>
                  </div>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    {l.click_count.toLocaleString()}
                    <span className="hidden text-muted-foreground sm:inline">
                      {l.click_count === 1 ? " click" : " clicks"}
                    </span>
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleCopy(l.short_code, l.domain_id)}
                    aria-label={`Copy ${shortUrl}`}
                    className="h-8 w-8 shrink-0 text-muted-foreground"
                  >
                    <Copy />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Paste-and-go: hands the address to the create page, where it can be customised. */
function QuickCreate() {
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const value = url.trim();
        void navigate({ to: "/dashboard/create", search: value ? { url: value } : {} });
      }}
      className="flex items-center gap-2 rounded-xl border border-input bg-card p-1.5 shadow-elegant transition-shadow focus-within:border-primary focus-within:glow-ring"
    >
      <Link2 aria-hidden className="ml-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Paste a long address"
        aria-label="Address to shorten"
        inputMode="url"
        className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
      />
      <Button type="submit">Shorten</Button>
    </form>
  );
}

function WeekChange({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) {
    return <span className="text-xs text-muted-foreground">No clicks the week before</span>;
  }
  const change = Math.round(((current - previous) / previous) * 100);
  const up = change >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-medium",
          up ? "text-success" : "text-destructive",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        {Math.abs(change)}%
      </span>
      vs the week before
    </span>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  accent = false,
  children,
}: {
  label: string;
  value: number | undefined;
  icon: React.ComponentType<{ className?: string }>;
  accent?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="group -mb-px -mr-px border-b border-r border-border p-5 sm:p-6">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className={cn("icon-nudge h-4 w-4", accent && "text-primary")} />
        {label}
      </dt>
      <dd className="mt-3">
        {value === undefined ? (
          <Skeleton className="h-9 w-20" />
        ) : (
          <span className="block text-3xl font-semibold tabular-nums tracking-[-0.03em] sm:text-4xl">
            {value.toLocaleString()}
          </span>
        )}
        <span className="mt-1.5 block min-h-4">{children}</span>
      </dd>
    </div>
  );
}

function TopLinks({ links }: { links: LinkRow[] | null }) {
  const max = links?.[0]?.click_count ?? 0;
  return (
    <section className="premium-card flex flex-col p-5 sm:p-6">
      <h2 className="font-semibold tracking-tight">Top links</h2>
      <p className="mt-1 text-sm text-muted-foreground">Most clicked so far.</p>
      {links === null ? (
        <div className="mt-6 space-y-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : links.length === 0 ? (
        <p className="mt-8 text-sm text-muted-foreground">
          Your most clicked links will be ranked here.
        </p>
      ) : (
        <ol className="mt-6 flex flex-1 flex-col justify-between gap-4">
          {links.map((l, i) => (
            <li key={l.id}>
              <RouterLink
                to="/dashboard/links/$linkId"
                params={{ linkId: l.id }}
                className="group block outline-none"
              >
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-mono group-hover:text-primary group-focus-visible:text-primary">
                    /{l.short_code}
                  </span>
                  <span className="font-medium tabular-nums">{l.click_count.toLocaleString()}</span>
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="animate-fill-x block h-full rounded-full bg-chart-1"
                    style={{
                      width: `${Math.max(3, (l.click_count / max) * 100)}%`,
                      animationDelay: `${i * 70}ms`,
                    }}
                  />
                </span>
              </RouterLink>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
