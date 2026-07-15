import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  chartTooltipContentStyle,
  chartGridProps,
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
} from "@/components/chart-tooltip-style";

// Three zoom levels. Mouse-wheel scrolling on the chart cycles between
// them: scroll up zooms IN (Year → Quarter → Month), scroll down zooms OUT.
// The same three levels are exposed as pills for click access + a11y.
type Zoom = "month" | "quarter" | "year";

const ZOOM_ORDER: Zoom[] = ["year", "quarter", "month"];
const ZOOM_LABEL: Record<Zoom, string> = {
  month: "Month",
  quarter: "Quarter",
  year: "Year",
};
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

type Bucket = {
  key: string;
  label: string;
  fullDate: string;
  total: number;
  unique: number;
};

type ClickRow = { clicked_at: string; ip_hash: string | null };

/**
 * Build the empty bucket scaffold for a given zoom level.
 * - year: Jan → Dec of the current calendar year (12 monthly buckets)
 * - quarter: trailing 90 days by day
 * - month: current calendar month by day (1 → last day)
 * `since` is the inclusive lower bound used for the Supabase query.
 */
function buildScaffold(zoom: Zoom): { scaffold: Bucket[]; since: Date; bucketOf: (d: Date) => string | null } {
  const now = new Date();
  const scaffold: Bucket[] = [];

  if (zoom === "year") {
    const year = now.getFullYear();
    const since = new Date(year, 0, 1);
    for (let m = 0; m < 12; m++) {
      const d = new Date(year, m, 1);
      scaffold.push({
        key: `${year}-${String(m + 1).padStart(2, "0")}`,
        label: MONTHS[m],
        fullDate: d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
        total: 0,
        unique: 0,
      });
    }
    const bucketOf = (d: Date) => {
      if (d.getFullYear() !== year) return null;
      return `${year}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    };
    return { scaffold, since, bucketOf };
  }

  if (zoom === "quarter") {
    const since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89);
    for (let i = 0; i < 90; i++) {
      const d = new Date(since.getFullYear(), since.getMonth(), since.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      scaffold.push({
        key,
        label: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
        fullDate: d.toLocaleDateString("en-GB", {
          weekday: "short", day: "2-digit", month: "short", year: "numeric",
        }),
        total: 0,
        unique: 0,
      });
    }
    const bucketOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { scaffold, since, bucketOf };
  }

  // month: current calendar month
  const year = now.getFullYear();
  const month = now.getMonth();
  const since = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < daysInMonth; i++) {
    const d = new Date(year, month, i + 1);
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
    scaffold.push({
      key,
      label: String(i + 1),
      fullDate: d.toLocaleDateString("en-GB", {
        weekday: "short", day: "2-digit", month: "short", year: "numeric",
      }),
      total: 0,
      unique: 0,
    });
  }
  const bucketOf = (d: Date) => {
    if (d.getFullYear() !== year || d.getMonth() !== month) return null;
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  return { scaffold, since, bucketOf };
}

/**
 * Monthly / Quarterly / Annually clicks chart with dual "Total" and
 * "Unique" area series. Unique-per-bucket = distinct `ip_hash`; rows with
 * a null ip_hash still count toward Total but not Unique.
 *
 * Mouse-wheel over the chart cycles zoom levels (up = in, down = out).
 */
export function MonthlyClicksChart({ linkIds }: { linkIds: string[] | null }) {
  const [zoom, setZoom] = useState<Zoom>("year");
  const [rows, setRows] = useState<Bucket[] | null>(null);
  const wheelLockRef = useRef(0);
  const chartRef = useRef<HTMLDivElement | null>(null);

  const { scaffold, since, bucketOf } = useMemo(() => buildScaffold(zoom), [zoom]);

  useEffect(() => {
    if (linkIds === null) {
      setRows(null);
      return;
    }
    if (linkIds.length === 0) {
      setRows(scaffold);
      return;
    }
    let cancelled = false;
    setRows(null);
    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("clicked_at, ip_hash")
        .in("link_id", linkIds)
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: true })
        .limit(50_000);
      if (cancelled) return;
      const byKey = new Map<string, { total: number; ips: Set<string> }>();
      for (const b of scaffold) byKey.set(b.key, { total: 0, ips: new Set() });
      if (!error && data) {
        for (const row of data as ClickRow[]) {
          const key = bucketOf(new Date(row.clicked_at));
          if (!key) continue;
          const bkt = byKey.get(key);
          if (!bkt) continue;
          bkt.total += 1;
          if (row.ip_hash) bkt.ips.add(row.ip_hash);
        }
      }
      setRows(
        scaffold.map((b) => {
          const bkt = byKey.get(b.key);
          return {
            ...b,
            total: bkt?.total ?? 0,
            unique: bkt?.ips.size ?? 0,
          };
        }),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [linkIds, zoom, scaffold, since, bucketOf]);

  const totals = useMemo(() => {
    if (!rows) return { total: 0, unique: 0 };
    return rows.reduce(
      (acc, r) => ({ total: acc.total + r.total, unique: acc.unique + r.unique }),
      { total: 0, unique: 0 },
    );
  }, [rows]);

  const description = useMemo(() => {
    if (zoom === "year") return `Total and unique clicks for ${new Date().getFullYear()}, January to December.`;
    if (zoom === "quarter") return "Total and unique clicks per day over the last 90 days.";
    return `Total and unique clicks per day for ${new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" })}.`;
  }, [zoom]);

  // Attach the wheel listener as non-passive so we can preventDefault the
  // page scroll while zooming. React's synthetic onWheel is passive by
  // default in modern React and would fire a console warning.
  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelLockRef.current < 220) return;
      wheelLockRef.current = now;
      setZoom((prev) => {
        const idx = ZOOM_ORDER.indexOf(prev);
        // deltaY > 0 = scroll down = zoom OUT (toward year)
        const next = e.deltaY > 0 ? idx - 1 : idx + 1;
        if (next < 0 || next >= ZOOM_ORDER.length) return prev;
        return ZOOM_ORDER[next];
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [rows]);

  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
                <BarChart3 className="h-4 w-4" />
              </span>
              Monthly Clicks
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden gap-4 text-right sm:flex">
              <Stat label="Total clicks" value={totals.total} accent="text-foreground" />
              <Stat label="Unique clicks" value={totals.unique} accent="text-primary" />
            </div>
            <div
              role="group"
              aria-label="Zoom level"
              className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5 text-xs"
            >
              {(["month", "quarter", "year"] as Zoom[]).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  aria-pressed={zoom === z}
                  className={
                    "rounded-md px-2.5 py-1 font-medium transition-colors " +
                    (zoom === z
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground")
                  }
                >
                  {ZOOM_LABEL[z]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {!rows ? (
          <Skeleton className="h-[300px] w-full" />
        ) : (
          <div
            className="h-[300px] w-full select-none"
            onWheel={handleWheel}
            role="img"
            aria-label={`Clicks chart, ${ZOOM_LABEL[zoom]} view. ${totals.total.toLocaleString()} total clicks, ${totals.unique.toLocaleString()} unique. Scroll to change zoom.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="mcc-total" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary-glow)" stopOpacity={0.55} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="mcc-unique" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...chartGridProps} />
                <XAxis
                  dataKey="label"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                  minTickGap={zoom === "year" ? 0 : 16}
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
                  contentStyle={chartTooltipContentStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={{ stroke: "var(--color-primary)", strokeOpacity: 0.35, strokeWidth: 1 }}
                  labelFormatter={(_l, payload) => {
                    const p = payload?.[0]?.payload as Bucket | undefined;
                    return p?.fullDate ?? "";
                  }}
                  formatter={(value: number, name: string) => [value.toLocaleString(), name]}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Total clicks"
                  stroke="var(--color-primary-glow)"
                  strokeWidth={2.5}
                  fill="url(#mcc-total)"
                  activeDot={{ r: 4, strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="unique"
                  name="Unique clicks"
                  stroke="var(--color-primary)"
                  strokeWidth={2}
                  fill="url(#mcc-unique)"
                  activeDot={{ r: 4, strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground sm:hidden">
          Total: {totals.total.toLocaleString()} · Unique: {totals.unique.toLocaleString()}
        </p>
        <p className="mt-1 hidden text-[11px] text-muted-foreground sm:block">
          Tip: scroll on the chart to zoom between Month, Quarter and Year.
        </p>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={"text-lg font-semibold tabular-nums " + accent}>
        {value.toLocaleString()}
      </span>
    </div>
  );
}
