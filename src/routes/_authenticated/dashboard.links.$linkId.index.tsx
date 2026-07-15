import { AcquisitionChannelsChart } from "@/components/AcquisitionChannelsChart";
import { RecentClicksStats } from "@/components/RecentClicksStats";
import { ClicksOverTimeCard } from "@/components/ClicksOverTimeCard";
import {
  ACQUISITION_CHANNEL_COLORS,
  categorizeReferrer,
  type AcquisitionChannel,
} from "@/lib/acquisition-channels";
import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BarChart3, Copy, Info, Link2, MousePointerClick, QrCode, Share2, Target, Users } from "lucide-react";
import { ShareLinkDialog } from "@/components/ShareLinkDialog";
import { LinkQRCode } from "@/components/LinkQRCode";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { buildShortUrl } from "@/config/app";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DeviceBreakdownCard, TopCountriesCard, TopLanguagesCard, useUniqueClicks } from "@/components/ClickBreakdowns";
import { ExportClicksButton } from "@/components/ExportClicksButton";
import {
  Tooltip as UITooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const Route = createFileRoute("/_authenticated/dashboard/links/$linkId/")({
  head: () => ({ meta: [{ title: "Link details — Lcinoly" }] }),
  component: LinkDetailPage,
});


type Range = "7" | "30" | "90";

type LinkFull = {
  id: string;
  short_code: string;
  original_url: string;
  title: string | null;
  is_active: boolean;
  click_count: number;
  created_at: string;
  expires_at: string | null;
  starts_at: string | null;
  favicon_url: string | null;
  backup_url_1: string | null;
  backup_url_2: string | null;
  domain_id: string | null;
  track_conversions: boolean | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  og_platform_overrides: unknown;
  fb_pixel_id: string | null;
  ga_measurement_id: string | null;
};

type DomainInfo = { id: string; domain: string };

type ClickRow = {
  id: string;
  clicked_at: string;
  referrer: string | null;
};

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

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

function LinkDetailPage() {
  const { linkId } = Route.useParams();
  const { user } = useAuth();
  const [link, setLink] = useState<LinkFull | null | "missing">(null);
  const [range, setRange] = useState<Range>("7");
  const [series, setSeries] = useState<{ date: string; fullDate: string; clicks: number }[] | null>(null);
  const [recent, setRecent] = useState<ClickRow[] | null>(null);
  const [domain, setDomain] = useState<DomainInfo | null>(null);
  const [conversions, setConversions] = useState<number | null>(null);
  const [clicksInRange, setClicksInRange] = useState<number | null>(null);
  const [seriesError, setSeriesError] = useState(false);
  const [seriesReloadKey, setSeriesReloadKey] = useState(0);
  const [channelFilter, setChannelFilter] = useState<AcquisitionChannel | null>(null);


  // Unique clicks (COUNT DISTINCT ip_hash) scoped to this link + selected range.
  const breakdownScope = useMemo(
    () =>
      link && link !== "missing"
        ? { linkIds: [link.id], days: parseInt(range, 10) }
        : { linkIds: null as string[] | null, days: parseInt(range, 10) },
    [link, range],
  );
  const uniqueClicks = useUniqueClicks(breakdownScope);

  useEffect(() => {
    if (!link || link === "missing" || !link.domain_id) {
      setDomain(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("custom_domains")
        .select("id, domain")
        .eq("id", link.domain_id!)
        .maybeSingle();
      if (!cancelled) setDomain((data as DomainInfo | null) ?? null);
    })();
    return () => { cancelled = true; };
  }, [link]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("links")
        .select("id, short_code, original_url, title, is_active, click_count, created_at, expires_at, starts_at, favicon_url, backup_url_1, backup_url_2, domain_id, track_conversions, utm_source, utm_medium, utm_campaign, utm_term, utm_content, og_title, og_description, og_image_url, og_platform_overrides, fb_pixel_id, ga_measurement_id")
        .eq("id", linkId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      setLink(data ?? "missing");
    })();
    return () => {
      cancelled = true;
    };
  }, [linkId, user?.id]);

  useEffect(() => {
    if (!link || link === "missing") return;
    let cancelled = false;
    setSeries(null);
    setSeriesError(false);
    setClicksInRange(null);
    const days = parseInt(range, 10);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("clicked_at")
        .eq("link_id", link.id)
        .gte("clicked_at", since.toISOString())
        .limit(10000);
      if (cancelled) return;
      if (error) {
        setSeriesError(true);
        setSeries([]);
        return;
      }
      const buckets = new Map<string, { fullDate: string; clicks: number }>();
      for (let i = 0; i < days; i++) {
        const d = new Date(since);
        d.setDate(since.getDate() + i);
        const fullDate = d.toLocaleDateString("en-GB", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
        buckets.set(fmtDay(d), { fullDate, clicks: 0 });
      }
      if (data) {
        for (const row of data) {
          const key = fmtDay(startOfDay(new Date(row.clicked_at)));
          const b = buckets.get(key);
          if (b) b.clicks += 1;
        }
      }
      setSeries(Array.from(buckets, ([date, v]) => ({ date, fullDate: v.fullDate, clicks: v.clicks })));
      setClicksInRange(data?.length ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [link, range, seriesReloadKey]);

  // Conversion count scoped to the same date range. Only fetched when the
  // link opts in to conversion tracking.
  useEffect(() => {
    if (!link || link === "missing" || !link.track_conversions) {
      setConversions(null);
      return;
    }
    let cancelled = false;
    setConversions(null);
    const days = parseInt(range, 10);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { count } = await supabase
        .from("conversion_events")
        .select("id", { count: "exact", head: true })
        .eq("link_id", link.id)
        .gte("converted_at", since.toISOString());
      if (!cancelled) setConversions(count ?? 0);
    })();
    return () => {
      cancelled = true;
    };
  }, [link, range]);


  // Recent clicks — scoped to the currently selected date range so that when
  // a user drills down into an acquisition channel, the "10 most recent"
  // reflect the same time window as the chart. Without a channel filter we
  // just fetch the last 10 rows in-range; with a filter we fetch a wider
  // page and categorize client-side (no server-side referrer regex needed).
  useEffect(() => {
    if (!link || link === "missing") return;
    let cancelled = false;
    setRecent(null);
    const days = parseInt(range, 10);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data } = await supabase
        .from("clicks")
        .select("id, clicked_at, referrer")
        .eq("link_id", link.id)
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: false })
        .limit(channelFilter ? 1000 : 10);
      if (cancelled) return;
      const rows = (data ?? []) as ClickRow[];
      const filtered = channelFilter
        ? rows.filter((r) => categorizeReferrer(r.referrer) === channelFilter).slice(0, 10)
        : rows.slice(0, 10);
      setRecent(filtered);
    })();
    return () => {
      cancelled = true;
    };
  }, [link, range, channelFilter]);

  const shortUrl = useMemo(
    () =>
      link && link !== "missing"
        ? buildShortUrl(link.short_code, domain?.domain ?? null)
        : "",
    [link, domain?.domain],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const [shareOpen, setShareOpen] = useState(false);



  if (link === "missing") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-muted-foreground">Link not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <RouterLink to="/dashboard/links">Back to links</RouterLink>
        </Button>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={100}>
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <RouterLink to="/dashboard/links">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to links
          </RouterLink>
        </Button>
        {link ? (
          <Button size="sm" onClick={() => setShareOpen(true)}>
            <Share2 className="mr-2 h-4 w-4" /> Share
          </Button>
        ) : null}
      </div>

      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle>{link ? (link.title?.trim() || link.short_code) : <Skeleton className="h-6 w-40" />}</CardTitle>
          <CardDescription>Link details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!link ? (
            <>
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={shortUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  {shortUrl}
                </a>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={handleCopy} aria-label="Copy short link">
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                {(() => {
                  const expired = link.expires_at && new Date(link.expires_at).getTime() <= Date.now();
                  const scheduled = link.starts_at && new Date(link.starts_at).getTime() > Date.now();
                  if (expired) return <Badge variant="destructive">Expired</Badge>;
                  if (scheduled)
                    return (
                      <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 dark:bg-blue-900/40 dark:text-blue-300">
                        Scheduled
                      </Badge>
                    );
                  if (link.is_active)
                    return (
                      <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900/40 dark:text-green-300">
                        Active
                      </Badge>
                    );
                  return <Badge variant="secondary">Disabled</Badge>;
                })()}
                <Badge
                  variant="outline"
                  className="border-border/60 text-[10px] font-normal text-muted-foreground"
                  title="Domain this link is hosted on"
                >
                  {link.domain_id ? (domain?.domain ?? "Custom domain") : "Default"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground break-all flex items-start gap-2">
                {link.favicon_url ? (
                  <img
                    src={link.favicon_url}
                    alt=""
                    width={16}
                    height={16}
                    className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                    }}
                  />
                ) : null}
                <span>
                  <span className="font-medium text-foreground">Original:</span> {link.original_url}
                </span>
              </p>
              {(link.backup_url_1 || link.backup_url_2) && (
                <div className="space-y-1 rounded-lg border border-border/60 bg-muted/30 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Link2 className="h-3.5 w-3.5 text-primary" />
                    Backup URLs
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                      +{[link.backup_url_1, link.backup_url_2].filter((u) => u && u.trim().length > 0).length}
                    </span>
                  </div>
                  {link.backup_url_1 && (
                    <p className="text-sm text-muted-foreground break-all">
                      <span className="font-medium text-foreground">1.</span> {link.backup_url_1}
                    </p>
                  )}
                  {link.backup_url_2 && (
                    <p className="text-sm text-muted-foreground break-all">
                      <span className="font-medium text-foreground">2.</span> {link.backup_url_2}
                    </p>
                  )}
                </div>
              )}
              {(link.utm_source || link.utm_medium || link.utm_campaign || link.utm_term || link.utm_content) && (
                <div className="space-y-1 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <BarChart3 className="h-3.5 w-3.5 text-primary" />
                    UTM parameters
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                      appended on redirect
                    </span>
                  </div>
                  <dl className="mt-1 grid grid-cols-1 gap-x-4 gap-y-0.5 text-xs text-muted-foreground sm:grid-cols-2">
                    {([
                      ["utm_source", link.utm_source],
                      ["utm_medium", link.utm_medium],
                      ["utm_campaign", link.utm_campaign],
                      ["utm_term", link.utm_term],
                      ["utm_content", link.utm_content],
                    ] as const)
                      .filter(([, v]) => v && v.trim().length > 0)
                      .map(([k, v]) => (
                        <div key={k} className="flex gap-2 break-all">
                          <dt className="font-mono text-foreground">{k}:</dt>
                          <dd className="font-mono">{v}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              )}
              {(link.og_title || link.og_description || link.og_image_url || link.og_platform_overrides) && (
                <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  {link.og_image_url ? (
                    <img
                      src={link.og_image_url}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-md object-cover"
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <Share2 className="h-3.5 w-3.5 text-primary" />
                      Social preview customized
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                        served to crawlers
                      </span>
                    </div>
                    {link.og_title && (
                      <div className="mt-1 truncate text-sm font-medium text-foreground">
                        {link.og_title}
                      </div>
                    )}
                    {link.og_description && (
                      <div className="line-clamp-2 text-xs text-muted-foreground">
                        {link.og_description}
                      </div>
                    )}
                  </div>
                </div>
              )}
              {(link.fb_pixel_id || link.ga_measurement_id) && (
                <div className="flex items-start gap-3 rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3">
                  <Target className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      Retargeting pixels
                      <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-300">
                        fires before redirect
                      </span>
                    </div>
                    <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {link.fb_pixel_id && (
                        <div className="contents">
                          <dt className="font-mono text-foreground">Facebook Pixel:</dt>
                          <dd className="truncate font-mono">{link.fb_pixel_id}</dd>
                        </div>
                      )}
                      {link.ga_measurement_id && (
                        <div className="contents">
                          <dt className="font-mono text-foreground">GA4:</dt>
                          <dd className="truncate font-mono">{link.ga_measurement_id}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-6 text-sm text-muted-foreground">
                <span>
                  <span className="font-medium text-foreground">Created:</span>{" "}
                  {new Date(link.created_at).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
                {link.starts_at ? (
                  <span>
                    <span className="font-medium text-foreground">Starts:</span>{" "}
                    {new Date(link.starts_at).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                ) : null}
                {link.expires_at ? (
                  <span>
                    <span className="font-medium text-foreground">Expires:</span>{" "}
                    {new Date(link.expires_at).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                ) : null}
                <span className="flex items-center gap-1.5">
                  <MousePointerClick className="h-4 w-4" />
                  <span className="font-medium text-foreground tabular-nums">{link.click_count}</span> total clicks
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  <span className="font-medium text-foreground tabular-nums">
                    {uniqueClicks === null ? "…" : uniqueClicks.toLocaleString()}
                  </span>{" "}
                  unique clicks
                  <span className="text-[11px] text-muted-foreground/80">
                    (last {range} days)
                  </span>
                  <UITooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label="About unique clicks"
                        className="text-muted-foreground/70 hover:text-foreground transition-colors"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-[240px] text-xs">
                      Based on browser identifier — may undercount across devices or after cache clearing.
                    </TooltipContent>
                  </UITooltip>
                </span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {link && typeof link !== "string" && link.track_conversions ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="premium-card bg-card border-0">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs uppercase tracking-wide">
                <Target className="h-3.5 w-3.5" />
                Conversions
              </CardDescription>
              <CardTitle className="text-3xl font-semibold tabular-nums">
                {conversions === null ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  conversions.toLocaleString()
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Recorded conversions in the last {range} days.
            </CardContent>
          </Card>
          <Card className="premium-card bg-card border-0">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5 text-xs uppercase tracking-wide">
                <Target className="h-3.5 w-3.5" />
                Conversion rate
              </CardDescription>
              <CardTitle className="text-3xl font-semibold tabular-nums">
                {conversions === null || clicksInRange === null ? (
                  <Skeleton className="h-8 w-16" />
                ) : clicksInRange === 0 ? (
                  "—"
                ) : (
                  `${((conversions / clicksInRange) * 100).toFixed(1)}%`
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Conversions ÷ clicks in the last {range} days
              {clicksInRange !== null ? ` (${clicksInRange.toLocaleString()} clicks)` : ""}.
            </CardContent>
          </Card>
        </div>
      ) : null}



      <Card className="premium-card bg-card border-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" /> QR Code
          </CardTitle>
          <CardDescription>Scan or download this QR to share the short link.</CardDescription>
        </CardHeader>
        <CardContent>
          {!link ? (
            <Skeleton className="h-[200px] w-[200px]" />
          ) : (
            <LinkQRCode
              value={shortUrl}
              filenameBase={`${link.short_code}-qr`}
              previewSize={200}
            />
          )}
        </CardContent>
      </Card>

      <ClicksOverTimeCard
        variant="line"
        title="Clicks Over Time"
        description="Daily click totals for this link."
        headerActions={
          <>
            <ExportClicksButton
              links={link ? [{ id: link.id, short_code: link.short_code, title: link.title, original_url: link.original_url }] : null}
              days={parseInt(range, 10)}
              totalClicksHint={link ? link.click_count : null}
              filenamePrefix={link ? `lcinoly-${link.short_code}` : "lcinoly-link"}
            />
            <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
              <TabsList>
                <TabsTrigger value="7">7 days</TabsTrigger>
                <TabsTrigger value="30">30 days</TabsTrigger>
                <TabsTrigger value="90">90 days</TabsTrigger>
              </TabsList>
            </Tabs>
          </>
        }
        status={seriesError ? "error" : series === null ? "loading" : "ready"}
        onRetry={() => setSeriesReloadKey((k) => k + 1)}
        data={series}
        lines={[
          {
            dataKey: "clicks",
            name: "Clicks",
            color: "url(#linkTotalStroke)",
            strokeWidth: 3,
            gradientStroke: {
              id: "linkTotalStroke",
              from: "var(--color-primary)",
              to: "var(--color-primary-glow)",
            },
          },
        ]}
        emptyMessage="No clicks in this range yet. Try a wider window, or share this link to start seeing activity."
      />

      {link ? (
        <AcquisitionChannelsChart
          linkIds={[link.id]}
          days={parseInt(range, 10)}
          scopeLabel={`Last ${range} days`}
          activeChannel={channelFilter}
          onSegmentClick={(c) =>
            setChannelFilter((prev) => (prev === c ? null : c))
          }
        />
      ) : null}

      {link && (
        <>
          <TopCountriesCard scope={breakdownScope} compact />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DeviceBreakdownCard scope={breakdownScope} compact />
            <TopLanguagesCard scope={breakdownScope} compact />
          </div>
        </>
      )}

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
          {link ? (
            <RecentClicksStats
              linkIds={[link.id]}
              days={parseInt(range, 10)}
              channel={channelFilter}
            />
          ) : null}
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
              {recent.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="text-muted-foreground">{relativeTime(c.clicked_at)}</span>
                  <span className="truncate max-w-[60%] text-right">
                    {c.referrer?.trim() ? (
                      <span title={c.referrer}>{c.referrer}</span>
                    ) : (
                      <span className="text-muted-foreground">Direct</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
    {link ? (
      <ShareLinkDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        shortUrl={shortUrl}
        title={link.title}
        filenameBase={link.short_code}
      />
    ) : null}
    </TooltipProvider>
  );
}
