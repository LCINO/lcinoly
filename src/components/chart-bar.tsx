// Shared premium bar styling for Recharts <BarChart /> instances across the
// app. Provides a reusable SVG <linearGradient> plus the matching <Bar />
// props (fill, rounded top, subtle hover brightness/glow) so every bar chart
// stays visually consistent by default while allowing intentional accent
// variation per widget via the `tone` prop.
//
// Usage:
//   const gid = useBarGradientId("monthly-clicks");
//   <BarChart ...>
//     <BarGradient id={gid} tone="indigo" />
//     <Bar dataKey="clicks" {...barVisualProps(gid)} />
//   </BarChart>
//
// The gradient id MUST be unique per chart instance on the page — SVG <defs>
// live in a shared document namespace, so a colliding id causes later charts
// to fall back to a default fill (which reads as black on our dark surfaces).
import { useId } from "react";

export type BarTone = "indigo" | "violet" | "teal" | "amber";

type Stops = { top: string; topOpacity: number; bottom: string; bottomOpacity: number };

const TONES: Record<BarTone, Stops> = {
  // Default — Midnight Indigo palette. Bright indigo top fading into deep
  // midnight indigo at the base for a premium, dashboard-native feel.
  // Top: indigo-400 (#818CF8), Bottom: indigo-950 (#1E1B4B).
  indigo: {
    top: "#818CF8",
    topOpacity: 1,
    bottom: "#1E1B4B",
    bottomOpacity: 0.95,
  },
  // Slightly cooler variant — good for secondary overview charts.
  violet: {
    top: "var(--color-primary-glow)",
    topOpacity: 0.85,
    bottom: "var(--color-primary)",
    bottomOpacity: 0.5,
  },
  // Teal accent — for widgets that need to differentiate from primary bars.
  teal: {
    top: "rgb(94 234 212)", // teal-300
    topOpacity: 0.9,
    bottom: "rgb(20 184 166)", // teal-500
    bottomOpacity: 0.6,
  },
  amber: {
    top: "rgb(253 224 71)", // amber-300
    topOpacity: 0.9,
    bottom: "rgb(245 158 11)", // amber-500
    bottomOpacity: 0.6,
  },
};

/**
 * Generate a stable, unique gradient id for a chart instance. Suffix helps
 * disambiguate in dev tools when multiple charts share a page.
 */
export function useBarGradientId(suffix?: string): string {
  const base = useId().replace(/:/g, "");
  return `barfill-${base}${suffix ? `-${suffix}` : ""}`;
}

/** Renders the <defs><linearGradient/></defs> block for a bar fill. */
export function BarGradient({
  id,
  tone = "indigo",
}: {
  id: string;
  tone?: BarTone;
}) {
  const s = TONES[tone];
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={s.top} stopOpacity={s.topOpacity} />
        <stop offset="100%" stopColor={s.bottom} stopOpacity={s.bottomOpacity} />
      </linearGradient>
      {/* Active/hover gradient — bright purple regardless of resting tone. */}
      <linearGradient id={`${id}-active`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#C084FC" stopOpacity={1} />
        <stop offset="100%" stopColor="#7C3AED" stopOpacity={1} />
      </linearGradient>
    </defs>
  );
}

/**
 * Props to spread onto a Recharts <Bar />. Applies the gradient fill, a
 * subtle rounded top, a sensible max width, and a purple hover state
 * via `activeBar` referencing the sibling `${id}-active` gradient.
 */
export function barVisualProps(gradientId: string) {
  return {
    fill: `url(#${gradientId})`,
    radius: [10, 10, 0, 0] as [number, number, number, number],
    maxBarSize: 44,
    activeBar: {
      fill: `url(#${gradientId}-active)`,
      radius: [10, 10, 0, 0] as [number, number, number, number],
      style: {
        filter: "drop-shadow(0 8px 20px rgb(168 85 247 / 0.55))",
        transition: "filter 150ms ease-out",
      },
    },
  } as const;
}

