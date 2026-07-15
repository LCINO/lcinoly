// Small stats strip shown above "Recent Clicks" on the analytics and
// link details pages. Reflects the currently selected date range and,
// when a user drills down into an acquisition channel via the
// AcquisitionChannelsChart, is scoped to that channel too.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ACQUISITION_CHANNEL_COLORS,
  categorizeReferrer,
  type AcquisitionChannel,
} from "@/lib/acquisition-channels";

type Stats = { totalClicks: number; uniqueReferrers: number };

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function normalizeReferrer(raw: string | null | undefined): string {
  if (!raw) return "__direct__";
  const t = raw.trim();
  if (!t) return "__direct__";
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return url.hostname.toLowerCase();
  } catch {
    return t.toLowerCase();
  }
}

export function RecentClicksStats({
  linkIds,
  days,
  channel,
}: {
  linkIds: string[] | null;
  days: number;
  channel: AcquisitionChannel | null;
}) {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (linkIds === null) return;
    if (linkIds.length === 0) {
      setStats({ totalClicks: 0, uniqueReferrers: 0 });
      return;
    }
    let cancelled = false;
    setStats(null);
    const since = startOfDay(new Date());
    since.setDate(since.getDate() - (days - 1));
    (async () => {
      const { data, error } = await supabase
        .from("clicks")
        .select("referrer")
        .in("link_id", linkIds)
        .gte("clicked_at", since.toISOString())
        .limit(50_000);
      if (cancelled) return;
      if (error) {
        setStats({ totalClicks: 0, uniqueReferrers: 0 });
        return;
      }
      const rows = data ?? [];
      const filtered = channel
        ? rows.filter(
            (r) => categorizeReferrer(r.referrer as string | null) === channel,
          )
        : rows;
      const referrers = new Set<string>();
      for (const r of filtered) {
        referrers.add(normalizeReferrer(r.referrer as string | null));
      }
      setStats({
        totalClicks: filtered.length,
        uniqueReferrers: referrers.size,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [linkIds ? linkIds.join(",") : "__null__", days, channel]);

  return (
    <div
      className="flex flex-wrap items-center gap-2 pb-2"
      aria-live="polite"
      aria-atomic="true"
    >
      <StatPill
        label={channel ? `${channel} clicks` : "Clicks in range"}
        value={stats?.totalClicks}
        swatch={channel ? ACQUISITION_CHANNEL_COLORS[channel] : undefined}
      />
      <StatPill label="Unique referrers" value={stats?.uniqueReferrers} />
    </div>
  );
}

function StatPill({
  label,
  value,
  swatch,
}: {
  label: string;
  value: number | undefined;
  swatch?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs">
      {swatch ? (
        <span
          aria-hidden
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: swatch }}
        />
      ) : null}
      <span className="text-muted-foreground">{label}</span>
      {value === undefined ? (
        <Skeleton className="h-3 w-8" />
      ) : (
        <span className="font-medium tabular-nums text-foreground">
          {value.toLocaleString()}
        </span>
      )}
    </span>
  );
}
