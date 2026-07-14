/**
 * Open Graph / social preview helpers.
 *
 * Bot user-agent detection is intentionally a single fast regex — real users
 * pay only this one match on the normal redirect path.
 */

export type OgPlatform =
  | "facebook"
  | "twitter"
  | "linkedin"
  | "pinterest"
  | "whatsapp"
  | "telegram";

export const OG_PLATFORMS: OgPlatform[] = [
  "facebook",
  "twitter",
  "linkedin",
  "pinterest",
  "whatsapp",
  "telegram",
];

export const OG_PLATFORM_LABEL: Record<OgPlatform, string> = {
  facebook: "Facebook",
  twitter: "X / Twitter",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

export type OgFields = {
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
};

export type OgOverrides = Partial<Record<OgPlatform, OgFields>>;

// Single fast regex covering common social preview crawlers. See
// https://developers.facebook.com/docs/sharing/webmasters/crawler/
// https://developer.twitter.com/en/docs/twitter-for-websites/cards/guides/getting-started
export const BOT_UA_REGEX =
  /(facebookexternalhit|facebookcatalog|Facebot|Twitterbot|LinkedInBot|Pinterest|WhatsApp|TelegramBot|Slackbot|Slack-ImgProxy|Discordbot|SkypeUriPreview|vkShare|Applebot|redditbot|Bingbot|Googlebot|Embedly|iframely)/i;

export function isSocialCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return BOT_UA_REGEX.test(userAgent);
}

/** Map a crawler UA to the platform whose overrides should apply. */
export function detectOgPlatform(userAgent: string | null | undefined): OgPlatform | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  if (ua.includes("facebookexternalhit") || ua.includes("facebookcatalog") || ua.includes("facebot")) return "facebook";
  if (ua.includes("twitterbot")) return "twitter";
  if (ua.includes("linkedinbot")) return "linkedin";
  if (ua.includes("pinterest")) return "pinterest";
  if (ua.includes("whatsapp")) return "whatsapp";
  if (ua.includes("telegrambot")) return "telegram";
  return null;
}

export type OgRow = {
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  og_platform_overrides: unknown;
};

export function hasAnyOg(row: OgRow | null | undefined): boolean {
  if (!row) return false;
  return !!(row.og_title || row.og_description || row.og_image_url || row.og_platform_overrides);
}

/** Merge default OG fields with the (optional) per-platform overrides. */
export function resolveOg(row: OgRow, platform: OgPlatform | null): {
  title: string | null;
  description: string | null;
  image: string | null;
} {
  const overrides =
    (row.og_platform_overrides &&
      typeof row.og_platform_overrides === "object" &&
      !Array.isArray(row.og_platform_overrides)
      ? (row.og_platform_overrides as OgOverrides)
      : {}) as OgOverrides;
  const platformOverride = platform ? overrides[platform] ?? null : null;
  return {
    title: (platformOverride?.title ?? row.og_title) || null,
    description: (platformOverride?.description ?? row.og_description) || null,
    image: (platformOverride?.image_url ?? row.og_image_url) || null,
  };
}

/** Serialise the current in-form overrides state for insert/update. */
export function serializeOverrides(overrides: OgOverrides): OgOverrides | null {
  const out: OgOverrides = {};
  for (const p of OG_PLATFORMS) {
    const o = overrides[p];
    if (!o) continue;
    const t = o.title?.trim();
    const d = o.description?.trim();
    const i = o.image_url?.trim();
    const cleaned: OgFields = {};
    if (t) cleaned.title = t;
    if (d) cleaned.description = d;
    if (i) cleaned.image_url = i;
    if (Object.keys(cleaned).length > 0) out[p] = cleaned;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Parse a stored overrides jsonb into the strict typed shape. */
export function parseOverrides(value: unknown): OgOverrides {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: OgOverrides = {};
  for (const p of OG_PLATFORMS) {
    const v = (value as Record<string, unknown>)[p];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      out[p] = {
        title: typeof o.title === "string" ? o.title : null,
        description: typeof o.description === "string" ? o.description : null,
        image_url: typeof o.image_url === "string" ? o.image_url : null,
      };
    }
  }
  return out;
}

/** Escape a string for safe insertion into HTML attributes / text. */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
