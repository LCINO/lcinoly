import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Globe, AlertTriangle } from "lucide-react";

const WorldClickMap = lazy(() => import("@/components/WorldClickMap"));

class WorldMapErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    if (typeof console !== "undefined") {
      console.error("[WorldClickMap] failed to render:", error);
    }
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function WorldMapFallback() {
  return (
    <div
      role="img"
      aria-label="World map unavailable"
      className="relative flex h-[190px] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-md border border-dashed border-border/60 bg-gradient-to-br from-muted/30 to-muted/5 text-center sm:h-[240px] lg:h-[320px]"
    >
      <div className="absolute inset-0 opacity-10 [background-image:radial-gradient(circle_at_25%_40%,var(--color-primary)_0%,transparent_35%),radial-gradient(circle_at_75%_60%,var(--color-primary-glow)_0%,transparent_40%)]" />
      <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
        <Globe className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="relative flex items-center gap-1.5 text-sm font-medium text-foreground">
        <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        Map couldn't load
      </div>
      <p className="relative max-w-[220px] px-4 text-xs text-muted-foreground">
        Country data is still shown in the list on the right.
      </p>
    </div>
  );
}
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Globe2, MonitorSmartphone, AppWindow, Cpu, Languages, Building2 } from "lucide-react";
import countries from "i18n-iso-countries";
import enLocale from "i18n-iso-countries/langs/en.json";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  chartTooltipContentStyle,
  chartTooltipCursor,
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
} from "@/components/chart-tooltip-style";
import { cn } from "@/lib/utils";

// Register English country names once (module scope).
countries.registerLocale(enLocale as any);

function countryNameToIso2(name: string | null | undefined): string | null {
  if (!name) return null;
  const code = countries.getAlpha2Code(name, "en");
  return code ? code.toLowerCase() : null;
}

/**
 * Breakdown widgets for the advanced click-tracking columns
 * (device_type, browser, os, country). Purely additive UI —
 * consumes the columns populated by the log-click-advanced edge fn.
 */

export type BreakdownScope = { linkIds: string[] | null; days: number };

type Row = {
  device_type: string | null;
  browser: string | null;
  os: string | null;
  country: string | null;
  city: string | null;
  language: string | null;
  ip_hash: string | null;
};

/** "Dhaka, BD" — city plus its country code so names aren't ambiguous. */
export function cityLabel(
  city: string | null | undefined,
  country: string | null | undefined,
): string {
  const c = city?.trim();
  if (!c) return "Unknown";
  const iso = countryNameToIso2(country);
  if (iso) return `${c}, ${iso.toUpperCase()}`;
  const co = country?.trim();
  return co ? `${c}, ${co}` : c;
}

// ISO 639-1/2 primary language subtag → display name. Extend as needed.
// Codes not in this map (or null) render as "Unknown".
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  pt: "Portuguese",
  fr: "French",
  de: "German",
  it: "Italian",
  nl: "Dutch",
  ru: "Russian",
  pl: "Polish",
  tr: "Turkish",
  ar: "Arabic",
  fa: "Persian",
  he: "Hebrew",
  hi: "Hindi",
  bn: "Bangla",
  ur: "Urdu",
  ta: "Tamil",
  te: "Telugu",
  mr: "Marathi",
  gu: "Gujarati",
  pa: "Punjabi",
  ml: "Malayalam",
  kn: "Kannada",
  si: "Sinhala",
  ne: "Nepali",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  vi: "Vietnamese",
  th: "Thai",
  id: "Indonesian",
  ms: "Malay",
  tl: "Filipino",
  sw: "Swahili",
  uk: "Ukrainian",
  cs: "Czech",
  sk: "Slovak",
  ro: "Romanian",
  hu: "Hungarian",
  el: "Greek",
  sv: "Swedish",
  no: "Norwegian",
  nb: "Norwegian",
  da: "Danish",
  fi: "Finnish",
  bg: "Bulgarian",
  hr: "Croatian",
  sr: "Serbian",
  sl: "Slovenian",
  lt: "Lithuanian",
  lv: "Latvian",
  et: "Estonian",
  ca: "Catalan",
  eu: "Basque",
  gl: "Galician",
  is: "Icelandic",
  ga: "Irish",
  cy: "Welsh",
  am: "Amharic",
  az: "Azerbaijani",
  kk: "Kazakh",
  uz: "Uzbek",
  af: "Afrikaans",
  sq: "Albanian",
  hy: "Armenian",
  ka: "Georgian",
  mn: "Mongolian",
  my: "Burmese",
  km: "Khmer",
  lo: "Lao",
};

function languageCodeToName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  const c = String(code).trim().toLowerCase();
  if (!c) return "Unknown";
  return LANGUAGE_NAMES[c] ?? c.toUpperCase();
}

// Midnight Indigo accent palette (uses theme tokens).
const PIE_COLORS = [
  "var(--color-primary)",
  "var(--color-primary-glow)",
  "oklch(0.72 0.15 195)", // teal
  "oklch(0.68 0.19 340)", // magenta
  "oklch(0.78 0.17 85)",  // amber
  "oklch(0.62 0.18 25)",  // coral
];

const DEVICE_BUCKETS = ["Desktop", "Mobile", "Tablet", "Other"] as const;

function bucketDevice(raw: string | null | undefined): string {
  if (!raw) return "Other";
  const v = raw.trim();
  if (v === "Desktop" || v === "Mobile" || v === "Tablet") return v;
  return "Other";
}

function tally<K extends keyof Row>(rows: Row[], key: K, nullLabel: string) {
  const map = new Map<string, number>();
  for (const r of rows) {
    const v = r[key];
    const label = v && String(v).trim() ? String(v) : nullLabel;
    map.set(label, (map.get(label) ?? 0) + 1);
  }
  return Array.from(map, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value,
  );
}

function tallyDevice(rows: Row[]) {
  const map = new Map<string, number>(DEVICE_BUCKETS.map((b) => [b, 0]));
  for (const r of rows) {
    const b = bucketDevice(r.device_type);
    map.set(b, (map.get(b) ?? 0) + 1);
  }
  return Array.from(map, ([name, value]) => ({ name, value })).filter(
    (d) => d.value > 0,
  );
}

export function useClickBreakdowns({ linkIds, days }: BreakdownScope) {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (linkIds === null) {
      setRows(null);
      return;
    }
    if (linkIds.length === 0) {
      setRows([]);
      return;
    }
    let cancelled = false;
    setRows(null);
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("device_type, browser, os, country, city, language, ip_hash")
        .in("link_id", linkIds)
        .gte("clicked_at", since.toISOString())
        .limit(50_000);
      if (cancelled) return;
      setRows(error ? [] : ((data ?? []) as Row[]));
    })();
    return () => {
      cancelled = true;
    };
  }, [linkIds ? linkIds.join(",") : "", days]);

  return useMemo(() => {
    if (rows === null)
      return { loading: true as const, uniqueClicks: null as number | null };
    // Approximate unique visitors via COUNT(DISTINCT ip_hash). ip_hash is a
    // per-browser client identifier; rows with a null/empty hash aren't
    // counted as a "unique" — they contribute nothing here.
    const uniqueSet = new Set<string>();
    for (const r of rows) {
      const h = r.ip_hash?.trim();
      if (h) uniqueSet.add(h);
    }
    // Group language rows by their display name so "en" and unknown codes
    // are consistently labeled in the ranked list.
    const langRows = rows.map((r) => ({
      ...r,
      language: languageCodeToName(r.language),
    }));
    return {
      loading: false as const,
      total: rows.length,
      uniqueClicks: uniqueSet.size,
      devices: tallyDevice(rows),
      browsers: tally(rows, "browser", "Unknown"),
      os: tally(rows, "os", "Unknown"),
      countries: tally(rows, "country", "Unknown"),
      cities: tally(
        rows.map((r) => ({ ...r, city: cityLabel(r.city, r.country) })),
        "city",
        "Unknown",
      ),
      languages: tally(langRows, "language", "Unknown"),
    };
  }, [rows]);
}

function EmptyState({ label = "No data yet" }: { label?: string }) {
  return (
    <div className="flex h-[220px] w-full items-center justify-center rounded-lg border border-dashed border-border/60 text-sm text-muted-foreground">
      {label}
    </div>
  );
}

function DonutChart({
  data,
  height = 240,
}: {
  data: { name: string; value: number }[];
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="55%"
            outerRadius="85%"
            paddingAngle={2}
            stroke="var(--color-background)"
            strokeWidth={2}
          >
            {data.map((_, i) => (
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
            wrapperStyle={{
              fontSize: 12,
              color: "var(--color-muted-foreground)",
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function RankedBarList({
  data,
  total,
  topN,
  expandable,
  renderLeading,
}: {
  data: { name: string; value: number }[];
  total: number;
  topN: number;
  expandable?: boolean;
  renderLeading?: (name: string) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? data : data.slice(0, topN);
  if (data.length === 0 || total === 0) return <EmptyState />;
  const max = data[0]?.value ?? 1;
  return (
    <div className="space-y-2.5">
      <ul className={cn("space-y-2.5", expanded && "max-h-[320px] overflow-y-auto pr-2")}>
        {shown.map((row) => {
          const pct = total > 0 ? (row.value / total) * 100 : 0;
          const width = max > 0 ? (row.value / max) * 100 : 0;
          return (
            <li key={row.name} className="space-y-1">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-foreground">
                  {renderLeading?.(row.name)}
                  <span className="truncate">{row.name}</span>
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {row.value.toLocaleString()}{" "}
                  <span className="text-xs">({pct.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-primary-glow"
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {expandable && data.length > topN && (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? "Show less" : `View all (${data.length})`}
        </Button>
      )}
    </div>
  );
}

function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
      {children}
    </span>
  );
}

export function DeviceBreakdownCard({
  scope,
  compact,
}: {
  scope: BreakdownScope;
  compact?: boolean;
}) {
  const b = useClickBreakdowns(scope);
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <MonitorSmartphone className="h-4 w-4" />
          </IconBox>
          Sessions By Device
        </CardTitle>
        {!compact && (
          <CardDescription>Clicks grouped by device type.</CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <Skeleton className={compact ? "h-[200px] w-full" : "h-[240px] w-full"} />
        ) : b.total === 0 || b.devices.length === 0 ? (
          <EmptyState />
        ) : (
          <DonutChart data={b.devices} height={compact ? 220 : 260} />
        )}
      </CardContent>
    </Card>
  );
}

export function TopCountriesCard({
  scope,
  compact,
}: {
  scope: BreakdownScope;
  compact?: boolean;
}) {
  const b = useClickBreakdowns(scope);
  const topN = compact ? 5 : 5;
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <Globe2 className="h-4 w-4" />
          </IconBox>
          Top Countries
        </CardTitle>
        {!compact && (
          <CardDescription>Where your clicks are coming from.</CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
            {b.total > 0 && b.countries.length > 0 ? (
              <div className="min-w-0 overflow-hidden rounded-lg border border-border/60 bg-muted/30 p-2">
                <WorldMapErrorBoundary fallback={<WorldMapFallback />}>
                  <Suspense
                    fallback={
                      <div
                        role="status"
                        aria-label="Loading world map"
                        className="relative h-[190px] w-full overflow-hidden rounded-md bg-gradient-to-br from-muted/40 to-muted/10 sm:h-[240px] lg:h-[320px]"
                      >
                        <div className="absolute inset-0 animate-pulse bg-[radial-gradient(circle_at_30%_40%,var(--color-primary)_0%,transparent_35%),radial-gradient(circle_at_70%_60%,var(--color-primary-glow)_0%,transparent_40%)] opacity-20" />
                        <span className="sr-only">Loading world map…</span>
                      </div>
                    }
                  >
                    <WorldClickMap data={b.countries} />
                  </Suspense>
                </WorldMapErrorBoundary>
              </div>
            ) : (
              <div className="hidden lg:block" />
            )}
            <div className="min-w-0">
              <RankedBarList
                data={b.countries}
                total={b.total}
                topN={topN}
                expandable={!compact}
                renderLeading={(name) => {
                  const iso = countryNameToIso2(name);
                  if (!iso) return null;
                  return (
                    <span
                      className={`fi fi-${iso} inline-block h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-border/60 shadow-sm !bg-contain !bg-center !bg-no-repeat`}
                      aria-hidden="true"
                    />
                  );
                }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function BrowserBreakdownCard({ scope }: { scope: BreakdownScope }) {
  const b = useClickBreakdowns(scope);
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <AppWindow className="h-4 w-4" />
          </IconBox>
          Browsers
        </CardTitle>
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <RankedBarList data={b.browsers} total={b.total} topN={5} />
        )}
      </CardContent>
    </Card>
  );
}

export function OSBreakdownCard({ scope }: { scope: BreakdownScope }) {
  const b = useClickBreakdowns(scope);
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <Cpu className="h-4 w-4" />
          </IconBox>
          Operating Systems
        </CardTitle>
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <RankedBarList data={b.os} total={b.total} topN={5} />
        )}
      </CardContent>
    </Card>
  );
}

export function TopCitiesCard({
  scope,
  compact,
}: {
  scope: BreakdownScope;
  compact?: boolean;
}) {
  const b = useClickBreakdowns(scope);
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <Building2 className="h-4 w-4" />
          </IconBox>
          Top Cities
        </CardTitle>
        {!compact && (
          <CardDescription>
            Cities your clicks come from, with their country.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <RankedBarList
            data={b.cities}
            total={b.total}
            topN={5}
            expandable={!compact}
            renderLeading={(name) => {
              const iso = name.includes(", ")
                ? name.slice(name.lastIndexOf(", ") + 2).toLowerCase()
                : null;
              if (!iso || iso.length !== 2) return null;
              return (
                <span
                  className={`fi fi-${iso} inline-block h-4 w-6 shrink-0 rounded-[2px] ring-1 ring-border/60 shadow-sm !bg-contain !bg-center !bg-no-repeat`}
                  aria-hidden="true"
                />
              );
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function TopLanguagesCard({
  scope,
  compact,
}: {
  scope: BreakdownScope;
  compact?: boolean;
}) {
  const b = useClickBreakdowns(scope);
  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <IconBox>
            <Languages className="h-4 w-4" />
          </IconBox>
          Top Languages
        </CardTitle>
        {!compact && (
          <CardDescription>
            Browser-reported preferred language of your visitors.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {b.loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <RankedBarList
            data={b.languages}
            total={b.total}
            topN={5}
            expandable={!compact}
          />
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Small hook wrapper that returns just the scoped unique-click count
 * (approximated as COUNT(DISTINCT ip_hash)). Pages use this for the
 * "Unique Clicks" summary stat while other cards reuse `useClickBreakdowns`.
 */
export function useUniqueClicks(scope: BreakdownScope): number | null {
  const b = useClickBreakdowns(scope);
  return b.loading ? null : b.uniqueClicks;
}
