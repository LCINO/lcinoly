// "Acquisition Channels" — stacked bar chart categorizing clicks by
// referrer (Direct / Referral / Organic Search / Social) over the selected
// date range. Uses our shared Midnight Indigo accent palette and the
// established gradient-rounded-bar visual conventions.
//
// Bucketing: daily columns for ranges ≤ 30 days, monthly columns for
// longer spans (matches how MonthlyClicksChart already handles long ranges).
import { useEffect, useMemo, useState } from "react";
import { Compass } from "lucide-react";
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
import type { CSSProperties } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  chartGridProps,
  chartTooltipContentStyle,
  chartTooltipCursor,
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
} from "@/components/chart-tooltip-style";
import {
  ACQUISITION_CHANNELS,
  ACQUISITION_CHANNEL_COLORS,
  categorizeReferrer,
  type AcquisitionChannel,
} from "@/lib/acquisition-channels";

type Bucket = {
  key: string;
  label: string;
  fullLabel: string;
} & Record<AcquisitionChannel, number>;

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function fmtDay(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function fmtFullDay(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmtMonth(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}

function fmtFullMonth(d: Date): string {
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function buildBuckets(days: number): { buckets: Bucket[]; useMonthly: boolean } {
  const useMonthly = days > 30;
  const buckets: Bucket[] = [];
  if (useMonthly) {
    const now = new Date();
    // Number of months to cover, inclusive of the current month.
    const monthCount = days >= 365 ? 12 : Math.max(1, Math.ceil(days / 30));
    const start = startOfMonth(new Date(now.getFullYear(), now.getMonth() - (monthCount - 1), 1));
    for (let i = 0; i < monthCount; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: fmtMonth(d),
        fullLabel: fmtFullMonth(d),
        Direct: 0,
        Referral: 0,
        "Organic Search": 0,
        Social: 0,
      });
    }
  } else {
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      buckets.push({
        key: fmtDay(d),
        label: fmtDay(d),
        fullLabel: fmtFullDay(d),
        Direct: 0,
        Referral: 0,
        "Organic Search": 0,
        Social: 0,
      });
    }
  }
  return { buckets, useMonthly };
}

function bucketKeyFor(date: Date, useMonthly: boolean): string {
  if (useMonthly) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
  return fmtDay(startOfDay(date));
}

function ChannelsTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{
    dataKey?: string | number;
    value?: number;
    color?: string;
    payload?: Bucket;
  }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const total = ACQUISITION_CHANNELS.reduce(
    (s, c) => s + (row ? row[c] : 0),
    0,
  );
  return (
    <div
      className="rounded-xl px-3 py-2 text-xs shadow-2xl backdrop-blur-xl"
      style={chartTooltipContentStyle as CSSProperties}
    >
      {row ? (
        <div className="mb-1.5 font-medium" style={chartTooltipLabelStyle as CSSProperties}>
          {row.fullLabel}
        </div>
      ) : null}
      <ul className="space-y-1">
        {[...ACQUISITION_CHANNELS]
          .slice()
          .reverse()
          .map((c) => (
            <li key={c} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: ACQUISITION_CHANNEL_COLORS[c] }}
                />
                <span style={chartTooltipItemStyle as CSSProperties}>{c}</span>
              </span>
              <span className="font-medium tabular-nums text-foreground">
                {(row?.[c] ?? 0).toLocaleString()}
              </span>
            </li>
          ))}
        <li className="mt-1 flex items-center justify-between gap-4 border-t border-border/60 pt-1">
          <span className="text-muted-foreground">Total</span>
          <span className="font-medium tabular-nums text-foreground">
            {total.toLocaleString()}
          </span>
        </li>
      </ul>
    </div>
  );
}

export function AcquisitionChannelsChart({
  linkIds,
  days,
  scopeLabel,
  onSegmentClick,
  activeChannel,
}: {
  linkIds: string[] | null;
  days: number;
  scopeLabel?: string;
  onSegmentClick?: (channel: AcquisitionChannel) => void;
  activeChannel?: AcquisitionChannel | null;
}) {
  const [rows, setRows] = useState<Bucket[] | null>(null);
  const [error, setError] = useState(false);

  const { buckets: scaffold, useMonthly } = useMemo(() => buildBuckets(days), [days]);

  useEffect(() => {
    if (linkIds === null) {
      setRows(null);
      setError(false);
      return;
    }
    if (linkIds.length === 0) {
      setRows(scaffold);
      setError(false);
      return;
    }
    let cancelled = false;
    setRows(null);
    setError(false);
    const since = useMonthly
      ? startOfMonth(new Date(new Date().getFullYear(), new Date().getMonth() - (scaffold.length - 1), 1))
      : (() => {
          const d = startOfDay(new Date());
          d.setDate(d.getDate() - (scaffold.length - 1));
          return d;
        })();
    (async () => {
      const { data, error: err } = await supabase
        .from("clicks")
        .select("clicked_at, referrer")
        .in("link_id", linkIds)
        .gte("clicked_at", since.toISOString())
        .limit(50_000);
      if (cancelled) return;
      if (err) {
        setError(true);
        setRows(scaffold);
        return;
      }
      const map = new Map(scaffold.map((b) => [b.key, { ...b }]));
      for (const row of data ?? []) {
        const key = bucketKeyFor(new Date(row.clicked_at as string), useMonthly);
        const b = map.get(key);
        if (!b) continue;
        const channel = categorizeReferrer(row.referrer as string | null);
        b[channel] += 1;
      }
      setRows(Array.from(map.values()));
    })();
    return () => {
      cancelled = true;
    };
  }, [linkIds ? linkIds.join(",") : "", scaffold, useMonthly]);

  const total = useMemo(
    () =>
      rows
        ? rows.reduce(
            (s, r) => s + ACQUISITION_CHANNELS.reduce((ss, c) => ss + r[c], 0),
            0,
          )
        : 0,
    [rows],
  );

  const description = scopeLabel
    ? `${scopeLabel} · ${useMonthly ? "grouped by month" : "grouped by day"}`
    : useMonthly
      ? "Grouped by month"
      : "Grouped by day";

  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
            <Compass className="h-4 w-4" />
          </span>
          Acquisition Channels
        </CardTitle>
        <CardDescription>
          {description}. Where your clicks are coming from — direct, referral, organic search, or social.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {onSegmentClick ? (
          <div
            role="group"
            aria-label="Filter by acquisition channel"
            className="mb-3 flex flex-wrap gap-2"
          >
            {ACQUISITION_CHANNELS.map((c) => {
              const pressed = activeChannel === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={pressed}
                  aria-label={
                    pressed
                      ? `Clear ${c} filter`
                      : `Filter Recent Clicks by ${c}`
                  }
                  onClick={() => onSegmentClick(c)}
                  className={
                    "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background " +
                    (pressed
                      ? "border-primary/60 bg-primary/15 text-foreground"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted")
                  }
                >
                  <span
                    aria-hidden
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: ACQUISITION_CHANNEL_COLORS[c] }}
                  />
                  <span>{c}</span>
                </button>
              );
            })}
          </div>
        ) : null}
        {!rows ? (
          <Skeleton className="h-[320px] w-full" />
        ) : error ? (
          <div className="flex h-[320px] w-full items-center justify-center rounded-lg border border-dashed border-destructive/40 text-sm text-muted-foreground">
            Couldn't load acquisition channels.
          </div>
        ) : total === 0 ? (
          <div className="flex h-[320px] w-full items-center justify-center rounded-lg border border-dashed border-border/60 text-sm text-muted-foreground">
            No data yet
          </div>
        ) : (
          <div
            className="h-[320px] w-full"
            role="img"
            aria-label={(() => {
              const totals = ACQUISITION_CHANNELS.map(
                (c) => `${c} ${(rows ?? []).reduce((s, r) => s + r[c], 0)}`,
              ).join(", ");
              return `Acquisition channels stacked bar chart. ${description}. Totals: ${totals}. Total clicks ${total}.`;
            })()}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rows}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                barCategoryGap="18%"
              >
                <CartesianGrid {...chartGridProps} />
                <XAxis
                  dataKey="label"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--color-muted-foreground)" }}
                  interval="preserveStartEnd"
                  minTickGap={12}
                />
                <YAxis
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  width={32}
                  tick={{ fill: "var(--color-muted-foreground)" }}
                />
                <Tooltip
                  cursor={chartTooltipCursor}
                  content={<ChannelsTooltip />}
                  contentStyle={chartTooltipContentStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                />
                <Legend
                  verticalAlign="bottom"
                  height={28}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{
                    fontSize: 12,
                    paddingTop: 8,
                    color: "var(--color-muted-foreground)",
                  }}
                />
                {ACQUISITION_CHANNELS.map((channel, idx) => {
                  const isTop = idx === ACQUISITION_CHANNELS.length - 1;
                  const dimmed = activeChannel != null && activeChannel !== channel;
                  return (
                    <Bar
                      key={channel}
                      dataKey={channel}
                      name={channel}
                      stackId="channels"
                      fill={ACQUISITION_CHANNEL_COLORS[channel]}
                      fillOpacity={dimmed ? 0.25 : 1}
                      maxBarSize={44}
                      // Round the top of the topmost stack segment (Social).
                      // When Social=0 for a given column, Recharts still draws
                      // the segment beneath with a flat top, which reads as
                      // intentional; adding radius to every layer causes
                      // visible seams inside the stack.
                      radius={isTop ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                      onClick={
                        onSegmentClick
                          ? () => onSegmentClick(channel)
                          : undefined
                      }
                      style={onSegmentClick ? { cursor: "pointer" } : undefined}
                    />
                  );
                })}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
