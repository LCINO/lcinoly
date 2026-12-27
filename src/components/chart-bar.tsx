// Shared premium bar styling for Recharts <BarChart /> instances across the
// app. Provides a reusable SVG <linearGradient> plus the matching <Bar />
// props (fill, rounded top, subtle hover brightness/glow) so every bar chart
// stays visually consistent by default while allowing intentional accent
// variation per widget via the `tone` prop.
//
// Usage:
//   const gid = useBarGradientId("monthly-clicks");
//   <BarChart ...>
//     <BarGradient id={gid} tone="coral" />
//     <Bar dataKey="clicks" {...barVisualProps(gid)} />
//   </BarChart>
//
// The gradient id MUST be unique per chart instance on the page — SVG <defs>
// live in a shared document namespace, so a colliding id causes later charts
// to fall back to a default fill.
import { useId } from "react";

export type BarTone = "coral" | "pine" | "amber" | "plum";

type Stops = { top: string; topOpacity: number; bottom: string; bottomOpacity: number };

const tone = (token: string): Stops => ({
  top: `var(--color-${token})`,
  topOpacity: 1,
  bottom: `var(--color-${token})`,
  bottomOpacity: 0.78,
});

// Theme tokens, so every series is tuned for the light and the dark surface.
const TONES: Record<BarTone, Stops> = {
  coral: tone("chart-1"), // default: total clicks
  pine: tone("chart-2"), // second series: unique clicks
  plum: tone("chart-3"),
  amber: tone("chart-4"),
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
  tone = "coral",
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
 * subtle rounded top, a sensible max width, and a solid hover state
 * via `activeBar` referencing the sibling `${id}-active` gradient.
 */
export function barVisualProps(gradientId: string) {
  return {
    fill: `url(#${gradientId})`,
    radius: [4, 4, 0, 0] as [number, number, number, number],
    maxBarSize: 28,
    activeBar: {
      fill: `url(#${gradientId}-active)`,
    },
  } as const;
}

