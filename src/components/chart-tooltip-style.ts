// Shared Recharts <Tooltip /> styling for the dark themed dashboard.
// Ensures tooltip background, borders and text are readable on dark surfaces.
import type { CSSProperties } from "react";

export const chartTooltipContentStyle: CSSProperties = {
  background: "hsl(232 45% 8% / 0.96)",
  border: "1px solid hsl(232 30% 28% / 0.6)",
  borderRadius: 12,
  fontSize: 12,
  color: "hsl(0 0% 98%)",
  boxShadow: "0 20px 40px -20px rgb(0 0 0 / 0.6)",
  backdropFilter: "blur(8px)",
};

export const chartTooltipLabelStyle: CSSProperties = {
  color: "hsl(0 0% 98%)",
  fontWeight: 600,
  marginBottom: 4,
};

export const chartTooltipItemStyle: CSSProperties = {
  color: "hsl(0 0% 92%)",
};

export const chartTooltipCursor = { fill: "rgba(255,255,255,0.04)" };

// Shared CartesianGrid style — subtle horizontal-only gridlines, matching
// Linear/Stripe/Vercel-style dashboards. Spread onto every <CartesianGrid />.
export const chartGridProps = {
  strokeDasharray: "3 6",
  stroke: "hsl(232 30% 60%)",
  strokeOpacity: 0.12,
  vertical: false,
} as const;

