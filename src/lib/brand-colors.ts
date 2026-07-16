// Central brand-color source of truth. Reused by the Premium share popup
// and by the public bio page brand-hover effect so the two never drift.

import type { SocialPlatform } from "@/lib/bio-blocks";

/** Canonical brand hex per social platform (matches ShareLinkDialog). */
export const SOCIAL_BRAND_COLORS: Record<SocialPlatform, string | null> = {
  facebook: "#1877F2",
  instagram: "#E4405F",
  twitter: "#000000",
  youtube: "#FF0000",
  linkedin: "#0A66C2",
  tiktok: "#000000",
  whatsapp: "#25D366",
  telegram: "#26A5E4",
  email: "#6366F1",
  custom: null,
};

/** Brand colors for non-social branded blocks. */
export const BRAND_COLORS = {
  facebook: "#1877F2",
  x: "#000000",
  twitter: "#000000",
  whatsapp: "#25D366",
  telegram: "#26A5E4",
  linkedin: "#0A66C2",
  pinterest: "#E60023",
  messenger: "#0084FF",
  email: "#6366F1",
  instagram: "#E4405F",
  youtube: "#FF0000",
  tiktok: "#000000",
  kofi: "#FF5E5B",
  paypal: "#003087",
  rss: "#EE802F",
} as const;

/**
 * Pick a readable foreground (white or near-black) for a solid brand fill,
 * using WCAG relative luminance. Returns "#FFFFFF" for dark brands and
 * "#111111" for very light brands.
 */
export function pickReadableForeground(hex: string): string {
  const c = hex.replace("#", "");
  if (c.length !== 3 && c.length !== 6) return "#FFFFFF";
  const full = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L > 0.6 ? "#111111" : "#FFFFFF";
}
