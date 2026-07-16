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
    top: "#C084FC",
    topOpacity: 1,
    bottom: "#7C3AED",
    bottomOpacity: 1,
  },
  // Slightly cooler variant — good for secondary overview charts.
  violet: {
    top: "var(--color-primary-glow)",
    topOpacity: 0.85,
    bottom: "var(--color-primary)",
    bottomOpacity: 0.5,
  },
  // Teal accent — used for Unique clicks alongside indigo Total bars.
  // Top: teal-300 (#5EEAD4), Bottom: teal-600 (#0D9488) at full opacity so
  // the fill reads solid on both light and dark surfaces.
  teal: {
    top: "#5EEAD4",
    topOpacity: 1,
    bottom: "#0D9488",
    bottomOpacity: 1,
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

/**
 * Renders the resting + active `<linearGradient/>` elements for a bar fill.
 *
 * IMPORTANT: this component must be placed inside a native `<defs>` element,
 * NOT as a direct child of a Recharts chart. Recharts filters its children
 * by recognised component type and silently drops unknown function
 * components — so `<BarGradient/>` as a direct BarChart child never renders,
 * every `fill="url(#…)"` resolves to nothing, and bars turn invisible.
 * Native `<defs>` is a recognised chart child, and React renders our
 * fragment as its content:
 *
 *   <BarChart>
 *     <defs><BarGradient id={gid} /></defs>
 *     ...
 *   </BarChart>
 */
export function BarGradient({
  id,
  tone = "indigo",
}: {
  id: string;
  tone?: BarTone;
}) {
  const s = TONES[tone];
  return (
    <>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={s.top} stopOpacity={s.topOpacity} />
        <stop offset="100%" stopColor={s.bottom} stopOpacity={s.bottomOpacity} />
      </linearGradient>
      {/* Active/hover gradient — same tone as resting, kept at full opacity
          so hover reads as a brighter version of the series colour rather
          than switching hue. */}
      <linearGradient id={`${id}-active`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={s.top} stopOpacity={1} />
        <stop offset="100%" stopColor={s.bottom} stopOpacity={1} />
      </linearGradient>
    </>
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

      style: {
        filter: "drop-shadow(0 8px 20px rgb(168 85 247 / 0.55))",
        transition: "filter 150ms ease-out",
      },
    },
  } as const;
}

