// Shared Recharts <Tooltip /> styling — theme-aware via CSS variables so
// tooltips remain readable in both dark (Midnight Indigo) and light modes.
import type { CSSProperties } from "react";

export const chartTooltipContentStyle: CSSProperties = {
  background: "color-mix(in oklab, var(--color-popover) 96%, transparent)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--color-popover-foreground)",
  boxShadow: "0 20px 40px -20px rgb(0 0 0 / 0.35)",
  backdropFilter: "blur(8px)",
};

export const chartTooltipLabelStyle: CSSProperties = {
  color: "var(--color-popover-foreground)",
  fontWeight: 600,
  marginBottom: 4,
};

export const chartTooltipItemStyle: CSSProperties = {
  color: "var(--color-popover-foreground)",
};

export const chartTooltipCursor = {
  fill: "color-mix(in oklab, var(--color-foreground) 6%, transparent)",
};

// Shared CartesianGrid style — subtle horizontal-only gridlines, matching
// Linear/Stripe/Vercel-style dashboards. Spread onto every <CartesianGrid />.
export const chartGridProps = {
  strokeDasharray: "3 6",
  stroke: "var(--color-muted-foreground)",
  strokeOpacity: 0.18,
  vertical: false,
} as const;
