import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  BarChart3,
  Chrome,
  Compass,
  Eye,
  Gauge,
  Globe2,
  HardDrive,
  Languages,
  LayoutGrid,
  Link2,
  MailOpen,
  MonitorSmartphone,
  MousePointerClick,
  GripVertical,
  Power,
  ShieldAlert,
  Smartphone,
  Target,
  TrendingUp,
  X,
} from "lucide-react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import countries from "i18n-iso-countries";
import enLocale from "i18n-iso-countries/langs/en.json";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ClicksOverTimeCard, type ClicksSeriesRow } from "@/components/ClicksOverTimeCard";
import { AcquisitionChannelsChart } from "@/components/AcquisitionChannelsChart";
import { bucketClicks } from "@/lib/clicks-bucketing";
import {
  chartTooltipContentStyle,
  chartTooltipCursor,
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
} from "@/components/chart-tooltip-style";
import { cn } from "@/lib/utils";

countries.registerLocale(enLocale as any);

function countryNameToIso2(name: string): string | null {
  const code = countries.getAlpha2Code(name, "en");
  return code ? code.toLowerCase() : null;
}

export type WidgetType =
  | "kpi_summary"
  | "clicks_chart"
  | "top_links"
  | "top_countries"
  | "device_breakdown"
  | "browser_breakdown"
  | "bio_pages_summary"
  | "subscribers_count"
  | "domain_status"
  | "conversions_summary"
  | "rate_limit_usage"
  | "malicious_url_blocks"
  | "media_storage"
  | "pwa_install_funnel"
  | "languages_card"
  | "acquisition_channels";

export type WidgetCategory = "Analytics" | "Bio Page" | "Trust & Safety" | "System";

export type WidgetDef = {
  type: WidgetType;
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  category: WidgetCategory;
  minW: number;
  minH: number;
  defaultW: number;
  defaultH: number;
  adminOnly?: boolean;
};

export const WIDGET_DEFS: Record<WidgetType, WidgetDef> = {
  kpi_summary: {
    type: "kpi_summary",
    title: "KPI Summary",
    description: "Total links, clicks, active links, and clicks today.",
    icon: MousePointerClick, category: "Analytics",
    minW: 4, minH: 3, defaultW: 12, defaultH: 3,
  },
  clicks_chart: {
    type: "clicks_chart",
    title: "Clicks over time",
    description: "A trend chart of clicks across your selected range.",
    icon: BarChart3, category: "Analytics",
    minW: 6, minH: 6, defaultW: 8, defaultH: 8,
  },
  top_links: {
    type: "top_links",
    title: "Top links",
    description: "Your best performing short links.",
    icon: Link2, category: "Analytics",
    minW: 3, minH: 5, defaultW: 4, defaultH: 8,
  },
  top_countries: {
    type: "top_countries",
    title: "Top countries",
    description: "Where your clicks come from geographically.",
    icon: Globe2, category: "Analytics",
    minW: 3, minH: 5, defaultW: 4, defaultH: 6,
  },
  device_breakdown: {
    type: "device_breakdown",
    title: "Device breakdown",
    description: "Mobile, desktop, and tablet share of clicks.",
    icon: MonitorSmartphone, category: "Analytics",
    minW: 3, minH: 5, defaultW: 4, defaultH: 6,
  },
  browser_breakdown: {
    type: "browser_breakdown",
    title: "Browser breakdown",
    description: "Which browsers your visitors use.",
    icon: Chrome, category: "Analytics",
    minW: 3, minH: 5, defaultW: 4, defaultH: 6,
  },
  languages_card: {
    type: "languages_card",
    title: "Top languages",
    description: "Browser-reported preferred languages of your visitors.",
    icon: Languages, category: "Analytics",
    minW: 3, minH: 5, defaultW: 4, defaultH: 6,
  },
  acquisition_channels: {
    type: "acquisition_channels",
    title: "Acquisition channels",
    description: "Direct, referral, organic search, and social — stacked over time.",
    icon: Compass, category: "Analytics",
    minW: 6, minH: 7, defaultW: 8, defaultH: 9,
  },
  conversions_summary: {
    type: "conversions_summary",
    title: "Conversions",
    description: "Total conversion events and overall conversion rate.",
    icon: Target, category: "Analytics",
    minW: 3, minH: 3, defaultW: 4, defaultH: 4,
  },
  bio_pages_summary: {
    type: "bio_pages_summary",
    title: "Bio pages summary",
    description: "Total bio pages, total views, and your top performer.",
    icon: Eye, category: "Bio Page",
    minW: 3, minH: 4, defaultW: 4, defaultH: 5,
  },
  subscribers_count: {
    type: "subscribers_count",
    title: "Email subscribers",
    description: "Total email-capture subscribers, plus new in the selected range.",
    icon: MailOpen, category: "Bio Page",
    minW: 3, minH: 3, defaultW: 4, defaultH: 4,
  },
  domain_status: {
    type: "domain_status",
    title: "Custom domains",
    description: "Verified vs pending custom domains at a glance.",
    icon: Globe2, category: "System",
    minW: 3, minH: 3, defaultW: 4, defaultH: 4,
  },
  media_storage: {
    type: "media_storage",
    title: "Media storage",
    description: "How much of your media quota you've used.",
    icon: HardDrive, category: "System",
    minW: 3, minH: 3, defaultW: 4, defaultH: 4,
  },
  malicious_url_blocks: {
    type: "malicious_url_blocks",
    title: "Malicious URL blocks",
    description: "Links blocked by the Google Safe Browsing check.",
    icon: ShieldAlert, category: "Trust & Safety",
    minW: 3, minH: 3, defaultW: 4, defaultH: 4,
  },
  rate_limit_usage: {
    type: "rate_limit_usage",
    title: "Rate limit usage",
    description: "Allowed vs blocked requests over the last 24 hours (admin only).",
    icon: Gauge, category: "System",
    minW: 4, minH: 5, defaultW: 6, defaultH: 6,
    adminOnly: true,
  },
  pwa_install_funnel: {
    type: "pwa_install_funnel",
    title: "PWA install funnel",
    description: "Prompt shown → accepted → installed (admin only).",
    icon: Smartphone, category: "System",
    minW: 4, minH: 5, defaultW: 6, defaultH: 6,
    adminOnly: true,
  },
};

export const WIDGET_LIST: WidgetDef[] = Object.values(WIDGET_DEFS);

export const WIDGET_CATEGORIES: WidgetCategory[] = [
  "Analytics",
  "Bio Page",
  "Trust & Safety",
  "System",
];

export type LinkLite = {
  id: string;
  short_code: string;
  title: string | null;
  original_url: string;
  click_count: number;
  is_active: boolean;
};

export type DashboardData = {
  links: LinkLite[] | null; // null = loading
  days: number;
};

// ---------- shared helpers ----------

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const PIE_COLORS = [
  "var(--color-primary)",
  "var(--color-primary-glow)",
  "oklch(0.72 0.15 195)",
  "oklch(0.68 0.19 340)",
  "oklch(0.78 0.17 85)",
  "oklch(0.62 0.18 25)",
];

function EmptyMessage({ label = "No data for this period" }: { label?: string }) {
  return (
    <div className="flex h-full min-h-[120px] w-full items-center justify-center text-xs text-muted-foreground">
      {label}
    </div>
  );
}

// ---------- Widget shell ----------

function WidgetShell({
  def,
  editing,
  onRemove,
  children,
}: {
  def: WidgetDef;
  editing: boolean;
  onRemove?: () => void;
  children: ReactNode;
}) {
  const Icon = def.icon;
  return (
    <Card className="h-full w-full flex flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Icon className="h-4 w-4" />
          </span>
          <CardTitle className="text-sm font-semibold truncate">{def.title}</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          {editing && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={onRemove}
                aria-label="Remove widget"
              >
                <X className="h-4 w-4" />
              </Button>
              <span
                className="drag-handle flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted cursor-grab active:cursor-grabbing"
                aria-label="Drag widget"
              >
                <GripVertical className="h-4 w-4" />
              </span>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-auto">{children}</CardContent>
    </Card>
  );
}

// ---------- KPI ----------

function KpiSummary({ data }: { data: DashboardData }) {
  const { links, days } = data;
  const [clicksInRange, setClicksInRange] = useState<number | null>(null);
  const [clicksToday, setClicksToday] = useState<number | null>(null);

  useEffect(() => {
    if (!links) return;
    if (links.length === 0) { setClicksInRange(0); setClicksToday(0); return; }
    let cancelled = false;
    const ids = links.map((l) => l.id);
    const today = startOfDay(new Date()).toISOString();
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    setClicksInRange(null);
    setClicksToday(null);
    (async () => {
      const [rangeRes, todayRes] = await Promise.all([
        supabase.from("clicks").select("id", { count: "exact", head: true })
          .in("link_id", ids).gte("clicked_at", since.toISOString()),
        supabase.from("clicks").select("id", { count: "exact", head: true })
          .in("link_id", ids).gte("clicked_at", today),
      ]);
      if (cancelled) return;
      setClicksInRange(rangeRes.count ?? 0);
      setClicksToday(todayRes.count ?? 0);
    })();
    return () => { cancelled = true; };
  }, [links, days]);

  const items = [
    { label: "Total Links", value: links?.length, icon: Link2 },
    { label: `Clicks (last ${days}d)`, value: clicksInRange, icon: MousePointerClick },
    { label: "Active Links", value: links?.filter((l) => l.is_active).length, icon: Power },
    { label: "Clicks Today", value: clicksToday, icon: TrendingUp },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 h-full">
      {items.map((it) => {
        const Icon = it.icon;
        return (
          <div key={it.label} className="rounded-lg border border-border bg-muted/30 p-3 flex flex-col justify-center">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="h-3.5 w-3.5" />
              {it.label}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {it.value === undefined || it.value === null
                ? <Skeleton className="h-6 w-16" />
                : it.value.toLocaleString()}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Clicks chart ----------

function ClicksChartWidget({ data }: { data: DashboardData }) {
  const { links, days } = data;
  const [series, setSeries] = useState<ClicksSeriesRow[] | null>(null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!links) return;
    if (links.length === 0) { setSeries([]); setError(false); return; }
    let cancelled = false;
    setSeries(null); setError(false);
    const ids = links.map((l) => l.id);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data: rows, error: e } = await supabase
        .from("clicks")
        .select("clicked_at, ip_hash")
        .in("link_id", ids)
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: true })
        .limit(10000);
      if (cancelled) return;
      if (e) { setError(true); setSeries([]); return; }
      setSeries(bucketClicks(rows ?? [], "day", days));
    })();
    return () => { cancelled = true; };
  }, [links, days, reloadKey]);

  return (
    <div className="h-full -mx-2 -my-1 [&_.premium-card]:!bg-transparent [&_.premium-card]:!shadow-none [&_.premium-card]:!border-0">
      <ClicksOverTimeCard
        variant="bar"
        title=""
        description=""
        status={error ? "error" : series === null ? "loading" : "ready"}
        onRetry={() => setReloadKey((k) => k + 1)}
        data={series}
        bucket="day"
        barKey="clicks"
        barName="Total clicks"
        uniqueBarKey="uniqueClicks"
        uniqueBarName="Unique clicks"
        emptyMessage="No data for this period"
      />
    </div>
  );
}

// ---------- Top links ----------

function TopLinksWidget({ data }: { data: DashboardData }) {
  const { links, days } = data;
  const [counts, setCounts] = useState<Map<string, number> | null>(null);

  useEffect(() => {
    if (!links) return;
    if (links.length === 0) { setCounts(new Map()); return; }
    let cancelled = false;
    setCounts(null);
    const ids = links.map((l) => l.id);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data: rows } = await supabase
        .from("clicks")
        .select("link_id")
        .in("link_id", ids)
        .gte("clicked_at", since.toISOString())
        .limit(50000);
      if (cancelled) return;
      const m = new Map<string, number>();
      for (const r of rows ?? []) {
        const k = r.link_id as string;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      setCounts(m);
    })();
    return () => { cancelled = true; };
  }, [links, days]);

  if (!links || counts === null) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-md" />
            <Skeleton className="h-3 flex-1" />
            <Skeleton className="h-4 w-10" />
          </div>
        ))}
      </div>
    );
  }
  const ranked = links
    .map((l) => ({ link: l, count: counts.get(l.id) ?? 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  if (ranked.length === 0) return <EmptyMessage />;

  return (
    <ul className="divide-y divide-border/60">
      {ranked.map((r, i) => (
        <li key={r.link.id} className="flex items-center justify-between py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary/25 to-primary-glow/15 text-xs font-bold text-primary shrink-0">
              {i + 1}
            </span>
            <span className="truncate text-sm font-medium">
              {r.link.title?.trim() || r.link.short_code}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs tabular-nums text-muted-foreground shrink-0">
            <TrendingUp className="h-3 w-3 text-emerald-400" />
            {r.count.toLocaleString()}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ---------- generic breakdown fetch ----------

function useBreakdown(
  links: LinkLite[] | null,
  days: number,
  column: "country" | "device_type" | "browser",
) {
  const [rows, setRows] = useState<Array<{ name: string; value: number }> | null>(null);
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) { setRows([]); return; }
    let cancelled = false;
    setRows(null);
    const ids = links.map((l) => l.id);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data } = await supabase
        .from("clicks")
        .select(column)
        .in("link_id", ids)
        .gte("clicked_at", since.toISOString())
        .limit(50000);
      if (cancelled) return;
      const m = new Map<string, number>();
      for (const r of data ?? []) {
        const raw = (r as Record<string, unknown>)[column];
        const label = raw && String(raw).trim() ? String(raw) : "Unknown";
        m.set(label, (m.get(label) ?? 0) + 1);
      }
      setRows(Array.from(m, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value));
    })();
    return () => { cancelled = true; };
  }, [links, days, column]);
  return rows;
}

function TopCountriesWidget({ data }: { data: DashboardData }) {
  const rows = useBreakdown(data.links, data.days, "country");
  if (rows === null) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    );
  }
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (total === 0) return <EmptyMessage />;
  const max = rows[0]?.value ?? 1;
  return (
    <ul className="space-y-2.5">
      {rows.slice(0, 5).map((row) => {
        const pct = (row.value / total) * 100;
        const width = (row.value / max) * 100;
        const iso = countryNameToIso2(row.name);
        return (
          <li key={row.name} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                {iso ? (
                  <span
                    className={`fi fi-${iso} inline-block h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-border/60 !bg-contain !bg-center !bg-no-repeat`}
                    aria-hidden
                  />
                ) : null}
                <span className="truncate">{row.name}</span>
              </span>
              <span className="tabular-nums text-muted-foreground text-xs">
                {row.value.toLocaleString()} ({pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-primary-glow" style={{ width: `${width}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function DonutWidget({ rows }: { rows: Array<{ name: string; value: number }> | null }) {
  if (rows === null) {
    return (
      <div className="h-full w-full flex items-center justify-center">
        <Skeleton className="h-32 w-32 rounded-full" />
      </div>
    );
  }
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (total === 0) return <EmptyMessage />;
  return (
    <div className="h-full min-h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={rows.slice(0, 6)}
            dataKey="value"
            nameKey="name"
            innerRadius="55%"
            outerRadius="85%"
            paddingAngle={2}
            stroke="var(--color-background)"
            strokeWidth={2}
          >
            {rows.slice(0, 6).map((_, i) => (
              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            cursor={chartTooltipCursor}
            contentStyle={chartTooltipContentStyle}
            labelStyle={chartTooltipLabelStyle}
            itemStyle={chartTooltipItemStyle}
          />
          <Legend
            verticalAlign="bottom"
            height={28}
            iconType="circle"
            wrapperStyle={{ fontSize: 12, color: "var(--color-muted-foreground)" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function DeviceBreakdownWidget({ data }: { data: DashboardData }) {
  const rows = useBreakdown(data.links, data.days, "device_type");
  return <DonutWidget rows={rows} />;
}

function BrowserBreakdownWidget({ data }: { data: DashboardData }) {
  const rows = useBreakdown(data.links, data.days, "browser");
  return <DonutWidget rows={rows} />;
}

// ---------- exported entry ----------

export function WidgetRenderer({
  type,
  editing,
  onRemove,
  data,
}: {
  type: WidgetType;
  editing: boolean;
  onRemove?: () => void;
  data: DashboardData;
}) {
  const def = WIDGET_DEFS[type];
  if (!def) {
    return (
      <Card className="h-full w-full flex items-center justify-center">
        <div className="text-xs text-muted-foreground">Unknown widget: {type}</div>
      </Card>
    );
  }
  let body: ReactNode;
  switch (type) {
    case "kpi_summary": body = <KpiSummary data={data} />; break;
    case "clicks_chart": body = <ClicksChartWidget data={data} />; break;
    case "top_links": body = <TopLinksWidget data={data} />; break;
    case "top_countries": body = <TopCountriesWidget data={data} />; break;
    case "device_breakdown": body = <DeviceBreakdownWidget data={data} />; break;
    case "browser_breakdown": body = <BrowserBreakdownWidget data={data} />; break;
  }
  return (
    <WidgetShell def={def} editing={editing} onRemove={onRemove}>
      {body}
    </WidgetShell>
  );
}

export function EmptyDashboardState({ onEdit }: { onEdit: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
        <LayoutGrid className="h-8 w-8" />
      </div>
      <h2 className="text-lg font-semibold">Your custom dashboard is empty</h2>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm">
        Click Edit Layout to add your first widget and start building a dashboard tailored to your workflow.
      </p>
      <Button className="mt-6" onClick={onEdit}>Edit Layout</Button>
    </div>
  );
}

export function widgetCardClass(editing: boolean) {
  return cn("h-full", editing && "select-none");
}
