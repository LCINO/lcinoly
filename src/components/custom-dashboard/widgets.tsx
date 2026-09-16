import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  BarChart3,
  Chrome,
  Compass,
  Eye,
  Gauge,
  Globe2,
  Building2,
  HardDrive,
  Languages,
  LayoutGrid,
  Link2,
  MailOpen,
  MonitorSmartphone,
  MousePointerClick,
  GripVertical,
  Power,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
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
import { cityLabel } from "@/components/ClickBreakdowns";
import type { AnalyticsSummaryResult } from "@/lib/analytics-summary.functions";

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
  | "top_cities"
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
  | "acquisition_channels"
  | "ai_analytics_summary";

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
  top_cities: {
    type: "top_cities",
    title: "Top cities",
    description: "Which cities your clicks come from.",
    icon: Building2, category: "Analytics",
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
  ai_analytics_summary: {
    type: "ai_analytics_summary",
    title: "AI analytics summary",
    description: "A short, AI-written recap of your clicks for the selected range.",
    icon: Sparkles, category: "Analytics",
    minW: 4, minH: 5, defaultW: 6, defaultH: 6,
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
  column: "country" | "device_type" | "browser" | "city",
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

function useCityBreakdown(links: LinkLite[] | null, days: number) {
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
        .select("city, country")
        .in("link_id", ids)
        .gte("clicked_at", since.toISOString())
        .limit(50000);
      if (cancelled) return;
      const m = new Map<string, number>();
      for (const r of data ?? []) {
        const label = cityLabel(r.city, r.country);
        m.set(label, (m.get(label) ?? 0) + 1);
      }
      setRows(Array.from(m, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value));
    })();
    return () => { cancelled = true; };
  }, [links, days]);
  return rows;
}

function TopCitiesWidget({ data }: { data: DashboardData }) {
  const rows = useCityBreakdown(data.links, data.days);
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
        return (
          <li key={row.name} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{row.name}</span>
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

// ---------- Languages ----------

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", pt: "Portuguese",
  it: "Italian", nl: "Dutch", ru: "Russian", pl: "Polish", tr: "Turkish",
  ja: "Japanese", zh: "Chinese", ko: "Korean", ar: "Arabic", hi: "Hindi",
  id: "Indonesian", vi: "Vietnamese", th: "Thai", bn: "Bengali", sv: "Swedish",
  no: "Norwegian", da: "Danish", fi: "Finnish", cs: "Czech", el: "Greek",
  he: "Hebrew", uk: "Ukrainian", ro: "Romanian", hu: "Hungarian",
};
function languageCodeToName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  const c = String(code).trim().toLowerCase();
  if (!c) return "Unknown";
  const primary = c.split(/[-_]/)[0];
  return LANGUAGE_NAMES[primary] ?? primary.toUpperCase();
}

function LanguagesWidget({ data }: { data: DashboardData }) {
  const { links, days } = data;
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
      const { data: raw } = await supabase
        .from("clicks")
        .select("language")
        .in("link_id", ids)
        .gte("clicked_at", since.toISOString())
        .limit(50000);
      if (cancelled) return;
      const m = new Map<string, number>();
      for (const r of raw ?? []) {
        const label = languageCodeToName((r as { language: string | null }).language);
        m.set(label, (m.get(label) ?? 0) + 1);
      }
      setRows(Array.from(m, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value));
    })();
    return () => { cancelled = true; };
  }, [links, days]);

  if (rows === null) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-6 w-full" />)}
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
        return (
          <li key={row.name} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{row.name}</span>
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

// ---------- Acquisition Channels ----------

function AcquisitionChannelsWidget({ data }: { data: DashboardData }) {
  const linkIds = data.links ? data.links.map((l) => l.id) : null;
  return (
    <div className="h-full -mx-2 -my-1 [&_.premium-card]:!bg-transparent [&_.premium-card]:!shadow-none [&_.premium-card]:!border-0 [&_.premium-card]:!p-0">
      <AcquisitionChannelsChart linkIds={linkIds} days={data.days} />
    </div>
  );
}

// ---------- Conversions ----------

function ConversionsSummaryWidget({ data }: { data: DashboardData }) {
  const { links, days } = data;
  const [conversions, setConversions] = useState<number | null>(null);
  const [clicks, setClicks] = useState<number | null>(null);
  useEffect(() => {
    if (!links) return;
    if (links.length === 0) { setConversions(0); setClicks(0); return; }
    let cancelled = false;
    setConversions(null); setClicks(null);
    const ids = links.map((l) => l.id);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const [convRes, clickRes] = await Promise.all([
        supabase.from("conversion_events").select("id", { count: "exact", head: true })
          .in("link_id", ids).gte("converted_at", since.toISOString()),
        supabase.from("clicks").select("id", { count: "exact", head: true })
          .in("link_id", ids).gte("clicked_at", since.toISOString()),
      ]);
      if (cancelled) return;
      setConversions(convRes.count ?? 0);
      setClicks(clickRes.count ?? 0);
    })();
    return () => { cancelled = true; };
  }, [links, days]);
  if (conversions === null || clicks === null) {
    return <div className="space-y-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-32" /></div>;
  }
  const rate = clicks > 0 ? (conversions / clicks) * 100 : 0;
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <div>
        <div className="text-xs text-muted-foreground">Conversions (last {days}d)</div>
        <div className="text-3xl font-semibold tabular-nums">{conversions.toLocaleString()}</div>
      </div>
      <div>
        <div className="text-xs text-muted-foreground">Overall conversion rate</div>
        <div className="text-xl font-semibold tabular-nums text-primary">{rate.toFixed(2)}%</div>
      </div>
    </div>
  );
}

// ---------- Bio pages summary ----------

function BioPagesSummaryWidget() {
  const { user } = useAuth();
  const [state, setState] = useState<
    | null
    | { total: number; totalViews: number; top: { username: string; views: number } | null }
  >(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setState(null);
    (async () => {
      const { data: pages } = await supabase
        .from("bio_pages")
        .select("id, username")
        .eq("user_id", user.id);
      if (cancelled) return;
      const list = pages ?? [];
      if (list.length === 0) { setState({ total: 0, totalViews: 0, top: null }); return; }
      const ids = list.map((p) => p.id);
      const { data: counts } = await supabase.rpc("get_bio_page_view_counts", { _bio_page_ids: ids });
      if (cancelled) return;
      const rows = (counts ?? []) as Array<{ bio_page_id: string; total: number }>;
      const totalViews = rows.reduce((s, r) => s + Number(r.total ?? 0), 0);
      let top: { username: string; views: number } | null = null;
      for (const r of rows) {
        const p = list.find((x) => x.id === r.bio_page_id);
        if (!p) continue;
        const v = Number(r.total ?? 0);
        if (!top || v > top.views) top = { username: p.username, views: v };
      }
      setState({ total: list.length, totalViews, top });
    })();
    return () => { cancelled = true; };
  }, [user?.id]);
  if (!state) {
    return <div className="space-y-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-32" /></div>;
  }
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <div className="text-xs text-muted-foreground">Total bio pages</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{state.total.toLocaleString()}</div>
        </div>
        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <div className="text-xs text-muted-foreground">Total views</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{state.totalViews.toLocaleString()}</div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-gradient-to-br from-primary/10 to-transparent p-3">
        <div className="text-xs text-muted-foreground">Top performer</div>
        {state.top ? (
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold">@{state.top.username}</span>
            <span className="tabular-nums text-sm text-primary">{state.top.views.toLocaleString()} views</span>
          </div>
        ) : (
          <div className="mt-1 text-sm text-muted-foreground">No views yet</div>
        )}
      </div>
    </div>
  );
}

// ---------- Subscribers count ----------

function SubscribersCountWidget({ data }: { data: DashboardData }) {
  const { user } = useAuth();
  const { days } = data;
  const [state, setState] = useState<{ total: number; recent: number } | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setState(null);
    (async () => {
      const { data: pages } = await supabase
        .from("bio_pages")
        .select("id")
        .eq("user_id", user.id);
      if (cancelled) return;
      const ids = (pages ?? []).map((p) => p.id);
      if (ids.length === 0) { setState({ total: 0, recent: 0 }); return; }
      const since = startOfDay(new Date());
      since.setDate(since.getDate() - (days - 1));
      const [totalRes, recentRes] = await Promise.all([
        supabase.from("bio_page_subscribers").select("id", { count: "exact", head: true }).in("bio_page_id", ids),
        supabase.from("bio_page_subscribers").select("id", { count: "exact", head: true }).in("bio_page_id", ids).gte("created_at", since.toISOString()),
      ]);
      if (cancelled) return;
      setState({ total: totalRes.count ?? 0, recent: recentRes.count ?? 0 });
    })();
    return () => { cancelled = true; };
  }, [user?.id, days]);
  if (!state) return <div className="space-y-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-4 w-40" /></div>;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div>
        <div className="text-xs text-muted-foreground">Total subscribers</div>
        <div className="text-3xl font-semibold tabular-nums">{state.total.toLocaleString()}</div>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400">
          <TrendingUp className="h-3 w-3" />+{state.recent.toLocaleString()}
        </span>
        <span className="text-xs text-muted-foreground">new in the last {days} days</span>
      </div>
    </div>
  );
}

// ---------- Domain status ----------

function DomainStatusWidget() {
  const { user } = useAuth();
  const [state, setState] = useState<{ verified: number; pending: number; failed: number } | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setState(null);
    (async () => {
      const { data } = await supabase
        .from("custom_domains")
        .select("verification_status")
        .eq("user_id", user.id);
      if (cancelled) return;
      let v = 0, p = 0, f = 0;
      for (const row of data ?? []) {
        const s = (row as { verification_status: string }).verification_status;
        if (s === "verified") v++;
        else if (s === "failed") f++;
        else p++;
      }
      setState({ verified: v, pending: p, failed: f });
    })();
    return () => { cancelled = true; };
  }, [user?.id]);
  if (!state) return <div className="grid grid-cols-2 gap-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>;
  const total = state.verified + state.pending + state.failed;
  if (total === 0) return <EmptyMessage label="No custom domains yet" />;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
          <div className="text-xs text-emerald-400">Verified</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-400">{state.verified}</div>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <div className="text-xs text-amber-400">Pending</div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-amber-400">{state.pending}</div>
        </div>
      </div>
      {state.failed > 0 && (
        <div className="text-xs text-destructive">{state.failed} failed verification</div>
      )}
    </div>
  );
}

// ---------- Media storage ----------

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function MediaStorageWidget() {
  const { user } = useAuth();
  const [state, setState] = useState<{ used: number; quota: number; files: number } | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setState(null);
    (async () => {
      const { data } = await supabase.rpc("get_media_usage", { _user_id: user.id });
      if (cancelled) return;
      const row = (data ?? [])[0] as { used_bytes: number; file_count: number; quota_bytes: number } | undefined;
      setState({
        used: Number(row?.used_bytes ?? 0),
        quota: Number(row?.quota_bytes ?? 0),
        files: Number(row?.file_count ?? 0),
      });
    })();
    return () => { cancelled = true; };
  }, [user?.id]);
  if (!state) return <div className="space-y-2"><Skeleton className="h-8 w-40" /><Skeleton className="h-2 w-full" /></div>;
  const pct = state.quota > 0 ? Math.min(100, (state.used / state.quota) * 100) : 0;
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      <div>
        <div className="text-xs text-muted-foreground">Storage used</div>
        <div className="text-2xl font-semibold tabular-nums">
          {formatBytes(state.used)}
          {state.quota > 0 && (
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              / {formatBytes(state.quota)}
            </span>
          )}
        </div>
      </div>
      {state.quota > 0 && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className={cn(
                "h-full rounded-full bg-gradient-to-r",
                pct > 85 ? "from-destructive to-destructive/70" : "from-primary to-primary-glow",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="text-xs text-muted-foreground">{pct.toFixed(1)}% used · {state.files.toLocaleString()} files</div>
        </div>
      )}
      {state.quota === 0 && (
        <div className="text-xs text-muted-foreground">{state.files.toLocaleString()} files · no quota configured</div>
      )}
    </div>
  );
}

// ---------- Malicious URL blocks ----------

function MaliciousUrlBlocksWidget() {
  // Safe-Browsing rejections are enforced at create-time and not persisted to a
  // dedicated log table, so this widget shows the current tracked count (0)
  // with an inline note — kept as a placeholder shell so users can pin it now
  // and start seeing values once the block-log table lands.
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div>
        <div className="text-xs text-muted-foreground">Blocked create attempts</div>
        <div className="text-3xl font-semibold tabular-nums">0</div>
      </div>
      <div className="text-xs text-muted-foreground">
        Google Safe Browsing rejections aren't logged yet. This widget will populate once persisted blocking is enabled.
      </div>
    </div>
  );
}

// ---------- Rate limit usage (admin) ----------

type RateUsageRow = {
  action_type: "create_link" | "redirect";
  bucket_start: string;
  allowed_count: number;
  blocked_count: number;
};

function RateLimitUsageWidget() {
  const isAdmin = useIsAdmin();
  const [rows, setRows] = useState<RateUsageRow[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  useEffect(() => {
    if (isAdmin !== true) return;
    let cancelled = false;
    setRows(null);
    (async () => {
      const { data, error } = await supabase.rpc("admin_rate_limit_usage", {
        _lookback_seconds: 86400,
        _bucket_seconds: 3600,
      });
      if (cancelled) return;
      if (error) { setForbidden(true); setRows([]); return; }
      setRows((data ?? []) as RateUsageRow[]);
    })();
    return () => { cancelled = true; };
  }, [isAdmin]);
  if (isAdmin === null) return <Skeleton className="h-full w-full" />;
  if (!isAdmin || forbidden) {
    return <EmptyMessage label="Admin-only widget" />;
  }
  if (rows === null) return <Skeleton className="h-full w-full" />;
  const totals = {
    create_link: { allowed: 0, blocked: 0 },
    redirect: { allowed: 0, blocked: 0 },
  };
  for (const r of rows) {
    const t = totals[r.action_type];
    if (!t) continue;
    t.allowed += Number(r.allowed_count ?? 0);
    t.blocked += Number(r.blocked_count ?? 0);
  }
  const items: Array<{ label: string; key: "create_link" | "redirect" }> = [
    { label: "Link creation", key: "create_link" },
    { label: "Redirect visits", key: "redirect" },
  ];
  return (
    <div className="flex h-full flex-col gap-4">
      {items.map((it) => {
        const t = totals[it.key];
        const total = t.allowed + t.blocked;
        const pctBlocked = total > 0 ? (t.blocked / total) * 100 : 0;
        return (
          <div key={it.key} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{it.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {t.allowed.toLocaleString()} allowed · {t.blocked.toLocaleString()} blocked
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/60">
              <div className="bg-emerald-500/70" style={{ width: `${100 - pctBlocked}%` }} />
              <div className="bg-destructive/80" style={{ width: `${pctBlocked}%` }} />
            </div>
          </div>
        );
      })}
      <div className="mt-auto text-xs text-muted-foreground">Last 24 hours · 1h buckets</div>
    </div>
  );
}

// ---------- PWA install funnel (admin) ----------

function PwaInstallFunnelWidget({ data }: { data: DashboardData }) {
  const isAdmin = useIsAdmin();
  const { days } = data;
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [forbidden, setForbidden] = useState(false);
  useEffect(() => {
    if (isAdmin !== true) return;
    let cancelled = false;
    setCounts(null);
    (async () => {
      const start = new Date();
      start.setDate(start.getDate() - (days - 1));
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      const { data: rows, error } = await supabase.rpc("admin_pwa_event_counts", {
        _start: start.toISOString(),
        _end: end.toISOString(),
      });
      if (cancelled) return;
      if (error) { setForbidden(true); setCounts({}); return; }
      const m: Record<string, number> = {};
      for (const r of (rows ?? []) as Array<{ event: string; count: number }>) {
        m[r.event] = Number(r.count ?? 0);
      }
      setCounts(m);
    })();
    return () => { cancelled = true; };
  }, [isAdmin, days]);
  if (isAdmin === null) return <Skeleton className="h-full w-full" />;
  if (!isAdmin || forbidden) return <EmptyMessage label="Admin-only widget" />;
  if (!counts) return <Skeleton className="h-full w-full" />;
  const shown = counts["prompt_shown"] ?? 0;
  const accepted = counts["prompt_accepted"] ?? 0;
  const installed = counts["installed"] ?? 0;
  if (shown + accepted + installed === 0) return <EmptyMessage />;
  const max = Math.max(shown, accepted, installed, 1);
  const steps: Array<{ label: string; value: number; color: string }> = [
    { label: "Prompt shown", value: shown, color: "from-primary to-primary-glow" },
    { label: "Accepted", value: accepted, color: "from-primary to-primary-glow" },
    { label: "Installed", value: installed, color: "from-emerald-500 to-emerald-400" },
  ];
  return (
    <div className="flex h-full flex-col gap-3">
      {steps.map((s) => {
        const w = (s.value / max) * 100;
        return (
          <div key={s.label} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{s.label}</span>
              <span className="tabular-nums text-muted-foreground">{s.value.toLocaleString()}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-muted/60">
              <div className={cn("h-full rounded-full bg-gradient-to-r", s.color)} style={{ width: `${w}%` }} />
            </div>
          </div>
        );
      })}
      <div className="mt-auto text-xs text-muted-foreground">
        Conversion: {shown > 0 ? `${((installed / shown) * 100).toFixed(1)}%` : "—"} · last {days} days
      </div>
    </div>
  );
}

// ---------- AI analytics summary ----------

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const daysAgo = Math.round(hours / 24);
  return `${daysAgo} day${daysAgo === 1 ? "" : "s"} ago`;
}

function AiAnalyticsSummaryWidget({ data }: { data: DashboardData }) {
  const { days } = data;
  const { user } = useAuth();
  
  const [summary, setSummary] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loadingCache, setLoadingCache] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Read the cached summary only — never auto-generate on load.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoadingCache(true);
    setSummary(null);
    setGeneratedAt(null);
    setError(null);
    (async () => {
      const { data: row } = await supabase
        .from("ai_analytics_summaries")
        .select("summary, generated_at")
        .eq("user_id", user.id)
        .eq("date_range_days", days)
        .maybeSingle();
      if (cancelled) return;
      if (row) {
        setSummary(row.summary);
        setGeneratedAt(row.generated_at);
      }
      setLoadingCache(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id, days]);

  const run = async () => {
    setGenerating(true);
    setError(null);
    try {
      const { data: res, error: invokeErr } = await supabase.functions.invoke<
        AnalyticsSummaryResult
      >("suggest-og-description", {
        body: { action: "analytics_summary", days },
      });
      if (invokeErr || !res) throw invokeErr ?? new Error("no response");
      if (res.ok) {
        setSummary(res.summary);
        setGeneratedAt(res.generated_at);
      } else {
        setError(
          res.error === "no_data"
            ? "No clicks in this period yet."
            : "Couldn't generate summary — try again.",
        );
      }
    } catch (err) {
      console.error("[ai-analytics-summary] generate failed", err);
      setError("Couldn't generate summary — try again.");
    } finally {
      setGenerating(false);
    }
  };

  if (loadingCache) return <Skeleton className="h-full min-h-[120px] w-full" />;

  if (generating) {
    return (
      <div className="flex h-full flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="h-4 w-4 animate-pulse text-primary" />
          Writing your summary…
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-9/12" />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <p className="max-w-xs text-xs text-muted-foreground">
          Get a short, plain-English recap of your last {days} days of clicks.
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <Button size="sm" onClick={() => void run()}>
          <Sparkles className="mr-2 h-4 w-4" />
          Generate summary
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-[0.95rem] leading-relaxed text-foreground">{summary}</p>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <span className="text-xs text-muted-foreground">
          {generatedAt ? `Generated ${relativeTime(generatedAt)} · last ${days} days` : null}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => void run()}
        >
          <RefreshCw className="mr-2 h-3.5 w-3.5" />
          Regenerate
        </Button>
      </div>
    </div>
  );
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
    case "top_cities": body = <TopCitiesWidget data={data} />; break;
    case "device_breakdown": body = <DeviceBreakdownWidget data={data} />; break;
    case "browser_breakdown": body = <BrowserBreakdownWidget data={data} />; break;
    case "languages_card": body = <LanguagesWidget data={data} />; break;
    case "acquisition_channels": body = <AcquisitionChannelsWidget data={data} />; break;
    case "ai_analytics_summary": body = <AiAnalyticsSummaryWidget data={data} />; break;
    case "conversions_summary": body = <ConversionsSummaryWidget data={data} />; break;
    case "bio_pages_summary": body = <BioPagesSummaryWidget />; break;
    case "subscribers_count": body = <SubscribersCountWidget data={data} />; break;
    case "domain_status": body = <DomainStatusWidget />; break;
    case "media_storage": body = <MediaStorageWidget />; break;
    case "malicious_url_blocks": body = <MaliciousUrlBlocksWidget />; break;
    case "rate_limit_usage": body = <RateLimitUsageWidget />; break;
    case "pwa_install_funnel": body = <PwaInstallFunnelWidget data={data} />; break;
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
