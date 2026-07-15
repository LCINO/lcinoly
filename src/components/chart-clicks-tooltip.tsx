// Shared hover tooltip for the "Clicks over time" charts across the
// dashboard (multi-series line chart), analytics, and per-link pages
// (single-series bar chart). Renders a rich date header plus one row per
// visible series with a color swatch, name, and formatted count. Callers
// must include a `fullDate` string on each series datum for the header;
// when absent we fall back to the `date` field.
import type { CSSProperties } from "react";

type TooltipPayloadItem = {
  dataKey?: string | number;
  name?: string | number;
  value?: number;
  color?: string;
  payload?: Record<string, number | string>;
};

const dotStyle = (color?: string): CSSProperties => ({ background: color });

/**
 * Build a human-readable date label from a bucket key like "12 Jan".
 * Used by charts whose series rows don't include a precomputed `fullDate`.
 */
export function toFullDate(dateKey: string | undefined, referenceYear?: number): string {
  if (!dateKey) return "";
  // Try to parse "DD MMM" (en-GB short) into a real Date so we can produce
  // a "Mon, 12 Jan 2026" style label. If it fails, return the key verbatim.
  const now = new Date();
  const year = referenceYear ?? now.getFullYear();
  const parsed = new Date(`${dateKey} ${year}`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ClicksTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const first = payload[0]?.payload;
  const fullDate =
    (first?.fullDate as string | undefined) ??
    toFullDate(first?.date as string | undefined);
  const rawUnique = first?.uniqueClicks;
  const unique =
    typeof rawUnique === "number"
      ? rawUnique
      : typeof rawUnique === "string"
        ? Number(rawUnique)
        : null;
  const items = [...payload].sort((a, b) => {
    if (a.dataKey === "Total") return -1;
    if (b.dataKey === "Total") return 1;
    return (b.value ?? 0) - (a.value ?? 0);
  });
  return (
    <div className="rounded-xl border border-border bg-background/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-xl">
      {fullDate ? (
        <div className="mb-1.5 font-medium text-foreground">{fullDate}</div>
      ) : null}
      <ul className="space-y-1">
        {items.map((it) => (
          <li
            key={String(it.dataKey)}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden
                className="inline-block h-2 w-2 rounded-full"
                style={dotStyle(it.color)}
              />
              <span
                className={
                  it.dataKey === "Total" ? "font-medium text-foreground" : ""
                }
              >
                {String(it.name ?? it.dataKey)}
              </span>
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {(it.value ?? 0).toLocaleString()}
              <span className="ml-1 font-normal text-muted-foreground">
                {(it.value ?? 0) === 1 ? "click" : "clicks"}
              </span>
            </span>
          </li>
        ))}
        {unique !== null && Number.isFinite(unique) ? (
          <li className="flex items-center justify-between gap-4 border-t border-border/60 pt-1">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden
                className="inline-block h-2 w-2 rounded-full border border-foreground/40"
              />
              <span>Unique</span>
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {unique.toLocaleString()}
              <span className="ml-1 font-normal text-muted-foreground">
                {unique === 1 ? "visitor" : "visitors"}
              </span>
            </span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** Shared legend props — same font size + spacing for every clicks chart. */
export const clicksLegendProps = {
  wrapperStyle: { fontSize: 12, paddingTop: 8 } as CSSProperties,
  iconType: "circle" as const,
  iconSize: 8,
};

/** Shared axis props (label typography, tick styling, decimals). */
export const clicksXAxisProps = {
  dataKey: "date",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
  tickMargin: 6,
  tick: { fill: "var(--color-muted-foreground)" },
} as const;

export const clicksYAxisProps = {
  fontSize: 11,
  tickLine: false,
  axisLine: false,
  allowDecimals: false,
  width: 32,
  tick: { fill: "var(--color-muted-foreground)" },
} as const;
