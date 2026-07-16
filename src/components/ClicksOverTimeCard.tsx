// Shared "Clicks over time" card used by the dashboard, analytics, and
// per-link pages. Owns the visual chrome (icon-boxed title, header actions
// slot, description), the fixed chart geometry (container height, margins,
// bar spacing), and the three non-happy paths (loading skeleton, empty
// state with a helpful message, error fallback with retry). Two data
// modes:
//
//   variant="bar"  → single-series bar chart (analytics, per-link)
//   variant="line" → multi-series line chart with a highlighted `Total`
//                    stroke plus optional per-link overlays (dashboard)
//
// The card also owns three cross-cutting behaviours that are shared by
// every call site:
//   1. Accessibility: figure/role="img" wrapper with a summary aria-label
//      plus an sr-only <table> mirror of the visible window, so screen
//      reader users get the raw numbers without navigating the SVG.
//   2. Mouse-wheel zoom: wheel over the chart narrows/widens the visible
//      window (Shift+wheel pans instead), with a "Reset zoom" pill that
//      appears when zoomed. Page scroll is preserved at the extremes.
//   3. Bucket-aware labelling: an optional `bucket` prop toggles the
//      x-axis + sr-only table label format between day / month / quarter /
//      year. Bucketing itself happens at the call site (it owns the data
//      query).
import { AlertCircle, BarChart3, LineChart as LineChartIcon, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarGradient,
  barVisualProps,
  useBarGradientId,
  type BarTone,
} from "@/components/chart-bar";
import { chartGridProps } from "@/components/chart-tooltip-style";
import {
  ClicksTooltip,
  clicksLegendProps,
  clicksXAxisProps,
  clicksYAxisProps,
} from "@/components/chart-clicks-tooltip";
import type { ClicksBucket } from "@/lib/clicks-bucketing";

const CHART_HEIGHT = "h-[400px]";
const CHART_MARGIN = { top: 20, right: 8, left: -12, bottom: 8 } as const;
const BAR_CATEGORY_GAP = "18%";
const MIN_VISIBLE = 3;

export type ClicksSeriesRow = Record<string, number | string> & {
  date: string;
  fullDate?: string;
  uniqueClicks?: number;
};

export type ClicksLine = {
  dataKey: string;
  name?: string;
  color: string;
  strokeWidth?: number;
  gradientStroke?: {
    id: string;
    from: string;
    to: string;
  };
};

type CommonProps = {
  title: string;
  description?: string;
  headerActions?: ReactNode;
  status?: "loading" | "error" | "ready";
  errorMessage?: string;
  onRetry?: () => void;
  emptyMessage?: string;
  data: ClicksSeriesRow[] | null;
  /** Bucket size — affects axis + a11y labels only. Defaults to "day". */
  bucket?: ClicksBucket;
};

type BarVariantProps = CommonProps & {
  variant: "bar";
  barKey: string;
  barName?: string;
  tone?: BarTone;
  /** Optional second series rendered as a grouped bar next to the primary
   *  series with a distinct tone. When set, the primary bar represents
   *  Total clicks and this one Unique clicks. */
  uniqueBarKey?: string;
  uniqueBarName?: string;
  uniqueTone?: BarTone;
};

type LineVariantProps = CommonProps & {
  variant: "line";
  lines: ClicksLine[];
};

export type ClicksOverTimeCardProps = BarVariantProps | LineVariantProps;

export function ClicksOverTimeCard(props: ClicksOverTimeCardProps) {
  const {
    title,
    description,
    headerActions,
    status = "ready",
    errorMessage,
    onRetry,
    emptyMessage = "No click data yet. Share a link to see activity here.",
    data,
    variant,
    bucket = "day",
  } = props;

  const barGradientId = useBarGradientId("clicks-over-time");
  const uniqueBarGradientId = useBarGradientId("clicks-over-time-unique");
  const Icon = variant === "line" ? LineChartIcon : BarChart3;

  // Wheel-zoom state. `null` = full range; otherwise a half-open [start, end).
  const [zoom, setZoom] = useState<[number, number] | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Any time the underlying data length changes, reset zoom so a range
  // switch (e.g. 7d → 30d, or day → month) doesn't strand us on an
  // out-of-bounds window.
  const dataLen = data?.length ?? 0;
  useEffect(() => {
    setZoom(null);
  }, [dataLen, bucket]);

  const visible = useMemo<ClicksSeriesRow[]>(() => {
    if (!data) return [];
    if (!zoom) return data;
    const [s, e] = zoom;
    return data.slice(Math.max(0, s), Math.min(data.length, e));
  }, [data, zoom]);

  // React attaches wheel listeners as passive by default, so we register a
  // native non-passive listener to be able to preventDefault when we
  // actually change the visible window.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !data || data.length <= MIN_VISIBLE) return;

    const handler = (ev: WheelEvent) => {
      const [curStart, curEnd] = zoom ?? [0, data.length];
      const curLen = curEnd - curStart;
      const wheelingIn = ev.deltaY < 0;
      const atMinIn = wheelingIn && curLen <= MIN_VISIBLE;
      const atMaxOut = !wheelingIn && curLen >= data.length && !ev.shiftKey;
      if (atMinIn || atMaxOut) return;
      ev.preventDefault();

      if (ev.shiftKey) {
        const step = Math.max(1, Math.round(curLen * 0.1));
        const dir = wheelingIn ? -1 : 1;
        let ns = curStart + dir * step;
        let ne = curEnd + dir * step;
        if (ns < 0) {
          ne -= ns;
          ns = 0;
        }
        if (ne > data.length) {
          ns -= ne - data.length;
          ne = data.length;
        }
        setZoom(ns === 0 && ne === data.length ? null : [ns, ne]);
        return;
      }

      const rect = el.getBoundingClientRect();
      const relX = (ev.clientX - rect.left) / Math.max(1, rect.width);
      const anchorIdx = curStart + relX * curLen;
      const zoomFactor = wheelingIn ? 0.8 : 1.25;
      let newLen = Math.round(curLen * zoomFactor);
      newLen = Math.max(MIN_VISIBLE, Math.min(data.length, newLen));

      let ns = Math.round(anchorIdx - (anchorIdx - curStart) * (newLen / curLen));
      let ne = ns + newLen;
      if (ns < 0) {
        ne -= ns;
        ns = 0;
      }
      if (ne > data.length) {
        ns -= ne - data.length;
        ne = data.length;
      }
      ns = Math.max(0, ns);
      ne = Math.min(data.length, ne);
      setZoom(ns === 0 && ne === data.length ? null : [ns, ne]);
    };

    el.addEventListener("wheel", handler, { passive: false });
    return () => el.removeEventListener("wheel", handler);
  }, [data, zoom]);

  const isEmpty = data !== null && rowsAreEmpty(data, props);
  const zoomed = zoom !== null;

  const summaryLabel = useMemo(() => {
    if (!visible.length || variant !== "bar") return title;
    const key = (props as BarVariantProps).barKey;
    const values = visible.map((r) => Number(r[key] ?? 0));
    const total = values.reduce((s, v) => s + v, 0);
    const max = Math.max(0, ...values);
    const min = Math.min(0, ...values);
    return `${title}: ${visible.length} ${bucketNoun(bucket, visible.length)}, total ${total.toLocaleString()} clicks (min ${min}, max ${max}).`;
  }, [visible, variant, props, title, bucket]);

  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
              <Icon className="h-4 w-4" />
            </span>
            {title}
          </CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {headerActions ? (
          <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
        ) : null}
      </CardHeader>
      <CardContent>
        {status === "loading" || data === null ? (
          <Skeleton className={`${CHART_HEIGHT} w-full`} />
        ) : status === "error" ? (
          <ErrorFallback message={errorMessage} onRetry={onRetry} />
        ) : isEmpty ? (
          <EmptyState message={emptyMessage} Icon={Icon} />
        ) : (
          <figure
            ref={wrapperRef}
            role="img"
            aria-label={summaryLabel}
            
            className={`${CHART_HEIGHT} relative w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/60`}
            tabIndex={0}
          >
            {zoomed ? (
              <button
                type="button"
                onClick={() => setZoom(null)}
                className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border border-border bg-background/80 px-2.5 py-1 text-[11px] text-muted-foreground shadow-sm backdrop-blur hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                Reset zoom
              </button>
            ) : (
              <span
                aria-hidden
                className="absolute right-2 top-2 z-10 hidden rounded-full border border-border/60 bg-background/60 px-2 py-0.5 text-[10px] text-muted-foreground/80 backdrop-blur sm:inline"
              >
                Scroll to zoom · Shift+scroll to pan
              </span>
            )}
            <ResponsiveContainer width="100%" height="100%">
              {variant === "bar" ? (
                <BarChart
                  data={visible}
                  margin={CHART_MARGIN}
                  barCategoryGap={BAR_CATEGORY_GAP}
                >
                  <defs>
                    <BarGradient id={barGradientId} tone={props.tone ?? "indigo"} />
                    {props.uniqueBarKey ? (
                      <BarGradient id={uniqueBarGradientId} tone={props.uniqueTone ?? "teal"} />
                    ) : null}
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis {...clicksXAxisProps} />
                  <YAxis {...clicksYAxisProps} />
                  <Tooltip
                    cursor={{ fill: "color-mix(in oklab, var(--color-primary) 18%, transparent)", radius: 10 }}
                    content={<ClicksTooltip />}
                  />
                  <Legend {...clicksLegendProps} />
                  <Bar
                    dataKey={props.barKey}
                    name={props.barName ?? "Total clicks"}
                    {...barVisualProps(barGradientId)}
                    shape={(shapeProps: unknown) => (
                      <AccessibleBar
                        {...(shapeProps as AccessibleBarProps)}
                        gradientId={barGradientId}
                        dataKey={props.barKey}
                        seriesName={props.barName ?? "Total clicks"}
                      />
                    )}
                  />
                  {props.uniqueBarKey ? (
                    <Bar
                      dataKey={props.uniqueBarKey}
                      name={props.uniqueBarName ?? "Unique clicks"}
                      {...barVisualProps(uniqueBarGradientId)}
                      shape={(shapeProps: unknown) => (
                        <AccessibleBar
                          {...(shapeProps as AccessibleBarProps)}
                          gradientId={uniqueBarGradientId}
                          dataKey={props.uniqueBarKey!}
                          seriesName={props.uniqueBarName ?? "Unique clicks"}
                        />
                      )}
                    />
                  ) : null}
                </BarChart>
              ) : (
                <LineChart data={visible} margin={CHART_MARGIN}>
                  <defs>
                    {props.lines
                      .filter((l) => l.gradientStroke)
                      .map((l) => (
                        <linearGradient
                          key={l.gradientStroke!.id}
                          id={l.gradientStroke!.id}
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="0"
                        >
                          <stop offset="0%" stopColor={l.gradientStroke!.from} />
                          <stop offset="100%" stopColor={l.gradientStroke!.to} />
                        </linearGradient>
                      ))}
                  </defs>
                  <CartesianGrid {...chartGridProps} />
                  <XAxis {...clicksXAxisProps} />
                  <YAxis {...clicksYAxisProps} />
                  <Tooltip
                    cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }}
                    content={<ClicksTooltip />}
                  />
                  <Legend {...clicksLegendProps} />
                  {props.lines.map((l) => (
                    <Line
                      key={l.dataKey}
                      type="monotone"
                      dataKey={l.dataKey}
                      name={l.name ?? l.dataKey}
                      stroke={l.color}
                      strokeWidth={l.strokeWidth ?? 1.75}
                      dot={false}
                    />
                  ))}
                </LineChart>
              )}
            </ResponsiveContainer>
            <SrOnlyTable
              rows={visible}
              variant={variant}
              barKey={variant === "bar" ? (props as BarVariantProps).barKey : undefined}
              lines={variant === "line" ? (props as LineVariantProps).lines : undefined}
              bucket={bucket}
              caption={title}
            />
          </figure>
        )}
      </CardContent>
    </Card>
  );
}

function bucketNoun(bucket: ClicksBucket, n: number): string {
  const one =
    bucket === "day"
      ? "day"
      : bucket === "month"
        ? "month"
        : bucket === "quarter"
          ? "quarter"
          : "year";
  return n === 1 ? one : `${one}s`;
}

type AccessibleBarProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  payload?: ClicksSeriesRow;
  gradientId: string;
  dataKey: string;
  seriesName: string;
};

/**
 * Custom bar renderer that keeps the existing rounded-top gradient look
 * but also exposes each bar as a focusable `role="img"` node with a
 * descriptive aria-label. Renders a soft focus outline via a second
 * <rect> that only paints on :focus-visible.
 */
function AccessibleBar({
  x,
  y,
  width,
  height,
  payload,
  gradientId,
  dataKey,
  seriesName,
}: AccessibleBarProps) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }
  const r = Math.min(10, width / 2, height);
  const path = roundedTopPath(x, y, width, height, r);
  const clicks = Number(payload?.[dataKey] ?? NaN);
  const uniqueRaw = payload?.uniqueClicks;
  const unique = typeof uniqueRaw === "number" ? uniqueRaw : null;
  const dateLabel = (payload?.fullDate as string | undefined) ?? (payload?.date as string | undefined) ?? "";
  const labelClicks = Number.isFinite(clicks)
    ? `${clicks.toLocaleString()} ${clicks === 1 ? "click" : "clicks"}`
    : `${seriesName}`;
  const labelUnique = unique !== null ? `, ${unique.toLocaleString()} unique` : "";
  const aria = `${dateLabel}: ${labelClicks}${labelUnique}`;
  return (
    <g role="img" aria-label={aria} tabIndex={0} className="focus:outline-none group">
      <path d={path} fill={`url(#${gradientId})`} />
      <rect
        x={x - 1}
        y={y - 1}
        width={width + 2}
        height={height + 2}
        rx={r + 1}
        ry={r + 1}
        fill="none"
        stroke="var(--color-primary-glow)"
        strokeWidth={2}
        className="opacity-0 group-focus-visible:opacity-100 transition-opacity"
      />
    </g>
  );
}

// Rounded-top rectangle path (matches recharts' radius: [r,r,0,0]).
function roundedTopPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return (
    `M${x},${y + rr}` +
    `Q${x},${y} ${x + rr},${y}` +
    `L${x + w - rr},${y}` +
    `Q${x + w},${y} ${x + w},${y + rr}` +
    `L${x + w},${y + h}` +
    `L${x},${y + h}` +
    `Z`
  );
}

function SrOnlyTable({
  rows,
  variant,
  barKey,
  lines,
  bucket,
  caption,
}: {
  rows: ClicksSeriesRow[];
  variant: "bar" | "line";
  barKey?: string;
  lines?: ClicksLine[];
  bucket: ClicksBucket;
  caption: string;
}) {
  const bucketLabel =
    bucket === "day"
      ? "Date"
      : bucket === "month"
        ? "Month"
        : bucket === "quarter"
          ? "Quarter"
          : "Year";
  return (
    <table className="sr-only">
      <caption>
        {caption} — {rows.length} {bucketNoun(bucket, rows.length)}.
      </caption>
      <thead>
        <tr>
          <th scope="col">{bucketLabel}</th>
          {variant === "bar" && barKey ? (
            <th scope="col">Clicks</th>
          ) : (
            lines?.map((l) => (
              <th key={l.dataKey} scope="col">
                {l.name ?? l.dataKey}
              </th>
            ))
          )}
          <th scope="col">Unique visitors</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r.date)}>
            <th scope="row">{String(r.fullDate ?? r.date)}</th>
            {variant === "bar" && barKey ? (
              <td>{Number(r[barKey] ?? 0).toLocaleString()}</td>
            ) : (
              lines?.map((l) => (
                <td key={l.dataKey}>{Number(r[l.dataKey] ?? 0).toLocaleString()}</td>
              ))
            )}
            <td>{typeof r.uniqueClicks === "number" ? r.uniqueClicks.toLocaleString() : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function rowsAreEmpty(rows: ClicksSeriesRow[], props: ClicksOverTimeCardProps): boolean {
  if (rows.length === 0) return true;
  if (props.variant === "bar") {
    return rows.every((r) => Number(r[props.barKey] ?? 0) === 0);
  }
  const keys = props.lines.map((l) => l.dataKey);
  return rows.every((r) => keys.every((k) => Number(r[k] ?? 0) === 0));
}

function EmptyState({
  message,
  Icon,
}: {
  message: string;
  Icon: typeof BarChart3;
}) {
  return (
    <div
      className={`${CHART_HEIGHT} flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 px-6 text-center`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/30 to-primary-glow/20">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function ErrorFallback({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className={`${CHART_HEIGHT} flex flex-col items-center justify-center rounded-xl border border-dashed border-destructive/40 bg-destructive/5 px-6 text-center`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
        <AlertCircle className="h-6 w-6" />
      </div>
      <p className="text-sm font-medium text-foreground">
        Couldn&rsquo;t load click activity
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        {message ?? "Something went wrong while fetching this chart."}
      </p>
      {onRetry ? (
        <Button size="sm" variant="outline" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
