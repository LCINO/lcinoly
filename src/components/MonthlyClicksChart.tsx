import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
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
  chartTooltipCursor,
  chartTooltipItemStyle,
  chartTooltipLabelStyle,
} from "@/components/chart-tooltip-style";
import { BarGradient, barVisualProps, useBarGradientId } from "@/components/chart-bar";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Bucket = { key: string; month: string; clicks: number };

/**
 * Aggregates clicks on the caller's links by calendar month over the trailing
 * 12 months (inclusive of the current month). RLS on the `clicks` table
 * scopes the read to rows the user is allowed to see; we additionally filter
 * by the link IDs we already have on the page to avoid an over-fetch.
 *
 * `linkIds === null` → still loading upstream (show skeleton).
 * `linkIds === []`   → user has no links (show 12 empty months).
 */
export function MonthlyClicksChart({ linkIds }: { linkIds: string[] | null }) {
  const [rows, setRows] = useState<Bucket[] | null>(null);
  const gradientId = useBarGradientId("monthly-clicks");

  // Build the 12-month scaffold once per mount; each entry starts at 0 so
  // months with no activity still render as a flat bar.
  const scaffold = useMemo<Bucket[]>(() => {
    const out: Bucket[] = [];
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    for (let i = 0; i < 12; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      out.push({ key, month: MONTHS[d.getMonth()], clicks: 0 });
    }
    return out;
  }, []);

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

    const now = new Date();
    const since = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("clicked_at")
        .in("link_id", linkIds)
        .gte("clicked_at", since.toISOString())
        .order("clicked_at", { ascending: true })
        .limit(50_000);
      if (cancelled) return;
      const map = new Map(scaffold.map((b) => [b.key, 0]));
      if (!error && data) {
        for (const row of data) {
          const d = new Date(row.clicked_at);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
          if (map.has(key)) map.set(key, (map.get(key) ?? 0) + 1);
        }
      }
      setRows(scaffold.map((b) => ({ ...b, clicks: map.get(b.key) ?? 0 })));
    })();
    return () => {
      cancelled = true;
    };
  }, [linkIds, scaffold]);

  return (
    <Card className="premium-card bg-card border-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary/30 to-primary-glow/20 text-primary">
            <BarChart3 className="h-4 w-4" />
          </span>
          Monthly Clicks
        </CardTitle>
        <CardDescription>Total clicks per month over the last 12 months.</CardDescription>
      </CardHeader>
      <CardContent>
        {!rows ? (
          <Skeleton className="h-[280px] w-full" />
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="monthlyClicksFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary-glow)" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...chartGridProps} />
                <XAxis
                  dataKey="month"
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
                  cursor={chartTooltipCursor}
                  contentStyle={chartTooltipContentStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                />
                <Bar
                  dataKey="clicks"
                  name="Clicks"
                  fill="url(#monthlyClicksFill)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
