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
// All three call sites now render this component, so cross-page styling
// and behaviour stays lock-step by construction.
import { AlertCircle, BarChart3, LineChart as LineChartIcon } from "lucide-react";
import type { ReactNode } from "react";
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
import { chartGridProps, chartTooltipCursor } from "@/components/chart-tooltip-style";
import {
  ClicksTooltip,
  clicksLegendProps,
  clicksXAxisProps,
  clicksYAxisProps,
} from "@/components/chart-clicks-tooltip";

// One canonical chart height for every "Clicks over time" surface. Keeps
// the card silhouette identical across the dashboard, analytics, and
// per-link pages regardless of surrounding layout.
// Taller silhouette matches the airier reference design — more vertical
// breathing room between the top of the tallest bar and the card chrome.
const CHART_HEIGHT = "h-[400px]";
const CHART_MARGIN = { top: 20, right: 8, left: -12, bottom: 8 } as const;
// `barCategoryGap` and `maxBarSize` (set in barVisualProps) together give
// consistent bar spacing regardless of how many days the range covers.
const BAR_CATEGORY_GAP = "18%";

export type ClicksSeriesRow = Record<string, number | string> & {
  date: string;
  fullDate?: string;
};

export type ClicksLine = {
  /** Data key in each row, e.g. "Total" or a short_code. */
  dataKey: string;
  /** Optional custom label; defaults to `dataKey`. */
  name?: string;
  /** CSS color (or gradient url) for the stroke. */
  color: string;
  strokeWidth?: number;
  /** Render this stroke via an inline linearGradient (used for `Total`). */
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
};

type BarVariantProps = CommonProps & {
  variant: "bar";
  barKey: string;
  barName?: string;
  tone?: BarTone;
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
  } = props;

  // `useBarGradientId` is a hook: it MUST be called unconditionally on
  // every render, even in line mode where we don't use the id.
  const barGradientId = useBarGradientId("clicks-over-time");

  const Icon = variant === "line" ? LineChartIcon : BarChart3;

  const isEmpty = data !== null && rowsAreEmpty(data, props);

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
          <div className={`${CHART_HEIGHT} w-full`}>
            <ResponsiveContainer width="100%" height="100%">
              {variant === "bar" ? (
                <BarChart
                  data={data}
                  margin={CHART_MARGIN}
                  barCategoryGap={BAR_CATEGORY_GAP}
                >
                  <BarGradient id={barGradientId} tone={props.tone ?? "indigo"} />
                  <CartesianGrid {...chartGridProps} />
                  <XAxis {...clicksXAxisProps} />
                  <YAxis {...clicksYAxisProps} />
                  <Tooltip cursor={chartTooltipCursor} content={<ClicksTooltip />} />
                  <Legend {...clicksLegendProps} />
                  <Bar
                    dataKey={props.barKey}
                    name={props.barName ?? "Clicks"}
                    {...barVisualProps(barGradientId)}
                  />
                </BarChart>
              ) : (
                <LineChart data={data} margin={CHART_MARGIN}>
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
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function rowsAreEmpty(rows: ClicksSeriesRow[], props: ClicksOverTimeCardProps): boolean {
  if (rows.length === 0) return true;
  if (props.variant === "bar") {
    return rows.every((r) => Number(r[props.barKey] ?? 0) === 0);
  }
  // Line mode: empty if every configured series is zero across every row.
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
