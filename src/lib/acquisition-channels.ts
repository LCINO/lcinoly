// Shared referrer categorization for the "Acquisition Channels" chart.
// The `clicks.referrer` column stores a raw URL string (or null/empty for
// direct visits). We derive a channel bucket at query-time so no schema
// change or backfill is required and historical rows categorize the same
// way as new ones.

export type AcquisitionChannel =
  | "Direct"
  | "Organic Search"
  | "Social"
  | "Referral";

export const ACQUISITION_CHANNELS: readonly AcquisitionChannel[] = [
  "Direct",
  "Referral",
  "Organic Search",
  "Social",
] as const;

// Midnight Indigo accent palette — deliberately NOT blue-monochrome.
// Order/key mirrors ACQUISITION_CHANNELS so charts can iterate in stack order
// (Direct at the bottom, Social at the top, matching the visual hierarchy of
// most-owned → least-owned traffic).
export const ACQUISITION_CHANNEL_COLORS: Record<AcquisitionChannel, string> = {
  Direct: "var(--color-primary)",
  Referral: "oklch(0.72 0.15 195)", // teal
  "Organic Search": "var(--color-primary-glow)",
  Social: "oklch(0.78 0.17 85)", // amber
};

// Suffix-match: we normalize to a lowercase hostname and check `endsWith`
// on these so subdomains (e.g. m.facebook.com, l.instagram.com) categorize
// correctly.
const SEARCH_DOMAINS: readonly string[] = [
  "google.", // google.com, google.co.uk, google.de, ...
  "bing.com",
  "duckduckgo.com",
  "yahoo.com",
  "search.yahoo.com",
  "baidu.com",
  "yandex.com",
  "yandex.ru",
  "ecosia.org",
  "startpage.com",
  "brave.com",
  "qwant.com",
];

const SOCIAL_DOMAINS: readonly string[] = [
  "facebook.com",
  "fb.com",
  "fb.me",
  "m.facebook.com",
  "l.facebook.com",
  "x.com",
  "twitter.com",
  "t.co",
  "instagram.com",
  "l.instagram.com",
  "linkedin.com",
  "lnkd.in",
  "tiktok.com",
  "pinterest.com",
  "pin.it",
  "reddit.com",
  "old.reddit.com",
  "redd.it",
  "threads.net",
  "wa.me",
  "whatsapp.com",
  "web.whatsapp.com",
  "t.me",
  "telegram.me",
  "youtube.com",
  "youtu.be",
  "m.youtube.com",
  "snapchat.com",
  "discord.com",
  "discord.gg",
];

function parseHostname(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  try {
    // Support bare-hostname referrers (some clients strip the scheme).
    const url = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
    return url.hostname.toLowerCase();
  } catch {
    return null;
  }
}

function hostMatches(host: string, needles: readonly string[]): boolean {
  for (const n of needles) {
    if (n.endsWith(".")) {
      // Prefix match (e.g. "google.") — matches "google.com", "google.co.uk".
      if (host === n.slice(0, -1) || host.includes(n)) return true;
    } else {
      if (host === n || host.endsWith("." + n)) return true;
    }
  }
  return false;
}

/**
 * Bucket a raw referrer URL into one of four acquisition channels.
 * Rules:
 *  - null / empty / unparseable → "Direct"
 *  - known search engine host   → "Organic Search"
 *  - known social platform host → "Social"
 *  - any other external host    → "Referral"
 */
export function categorizeReferrer(
  referrer: string | null | undefined,
): AcquisitionChannel {
  const host = parseHostname(referrer);
  if (!host) return "Direct";
  if (hostMatches(host, SEARCH_DOMAINS)) return "Organic Search";
  if (hostMatches(host, SOCIAL_DOMAINS)) return "Social";
  return "Referral";
}
