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

/** Relative luminance 0..1 for a hex color. */
function relLuminance(hex: string): number {
  const c = hex.replace("#", "");
  const full = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
  if (full.length !== 6) return 0;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function adjustHexLightness(hex: string, delta: number): string {
  const c = hex.replace("#", "");
  const full = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
  if (full.length !== 6) return hex;
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const adj = (v: number) => clamp(v + delta * 255);
  const r = adj(parseInt(full.slice(0, 2), 16));
  const g = adj(parseInt(full.slice(2, 4), 16));
  const b = adj(parseInt(full.slice(4, 6), 16));
  const toHex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Return a brand color adjusted for readable contrast against the given
 * background hex. Darkens light brand colors on light backgrounds and
 * lightens dark brand colors on dark backgrounds.
 */
export function pickReadableBrandOn(brandHex: string, bgHex: string | null | undefined): string {
  const bg = (bgHex ?? "#FFFFFF").trim() || "#FFFFFF";
  const Lbg = relLuminance(bg);
  const Lbrand = relLuminance(brandHex);
  // Contrast ratio approximation.
  const contrast = (Lbg + 0.05) / (Lbrand + 0.05);
  const ratio = contrast >= 1 ? contrast : 1 / contrast;
  if (ratio >= 3) return brandHex;
  // Push brand darker on light bg, lighter on dark bg.
  const dir = Lbg > 0.5 ? -0.2 : 0.25;
  return adjustHexLightness(brandHex, dir);
}

export type BrandHoverStyle = "none" | "background_fill" | "element_color";
