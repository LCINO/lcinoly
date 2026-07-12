// Shared types and helpers for the bio-page block system.
// Public consumers (bio page + editor preview) render from these types.

import {
  Facebook,
  Instagram,
  Twitter,
  Youtube,
  Linkedin,
  Music2,
  MessageCircle,
  Send,
  Mail,
  Link as LinkIcon,
  type LucideIcon,
} from "lucide-react";

export type BlockType =
  | "link_button"
  | "heading"
  | "paragraph"
  | "social_link"
  | "image_gallery"
  | "map_address"
  | "embed_code"
  | "kofi_donation"
  | "paypal_donation"
  | "email_capture"
  | "rss_feed"
  | "youtube_videos";

export type EmailCaptureConfig = {
  heading?: string | null;
  button_label?: string | null;
};

export type RssFeedConfig = {
  feed_url: string;
  heading?: string | null;
};

export type YoutubeVideosConfig = {
  channel_id_or_handle: string;
  heading?: string | null;
};

export const EMAIL_CAPTURE_DEFAULT_HEADING = "Subscribe for updates";
export const EMAIL_CAPTURE_DEFAULT_BUTTON = "Subscribe";

export type EmbedType = "youtube" | "spotify" | "vimeo";

export type LinkButtonConfig = {
  link_id?: string | null;
  custom_label?: string | null;
  embed_type?: EmbedType | null;
};

export type TextBlockConfig = {
  text?: string | null;
};

export type SocialPlatform =
  | "facebook"
  | "instagram"
  | "twitter"
  | "youtube"
  | "linkedin"
  | "tiktok"
  | "whatsapp"
  | "telegram"
  | "email"
  | "custom";

export type SocialLinkConfig = {
  platform: SocialPlatform;
  url: string;
  custom_icon_label?: string | null;
};

export type ImageGalleryConfig = {
  image_urls: string[];
};

export type MapAddressConfig = {
  address: string;
  label?: string | null;
};

export type EmbedCodeConfig = {
  html: string;
  height?: number | null;
};

export type KofiDonationConfig = {
  kofi_username: string;
  button_label?: string | null;
};

export type PaypalDonationConfig = {
  paypal_username: string;
  button_label?: string | null;
};

export const KOFI_DEFAULT_LABEL = "Support me on Ko-fi";
export const PAYPAL_DEFAULT_LABEL = "Donate via PayPal";
export const EMBED_DEFAULT_HEIGHT = 400;
export const EMBED_MIN_HEIGHT = 80;
export const EMBED_MAX_HEIGHT = 1200;

/** Fully-hydrated block used by both editor preview and public renderer. */
export type BioBlock = {
  id: string;
  type: BlockType;
  config:
    | LinkButtonConfig
    | TextBlockConfig
    | SocialLinkConfig
    | ImageGalleryConfig
    | MapAddressConfig
    | EmbedCodeConfig
    | KofiDonationConfig
    | PaypalDonationConfig
    | Record<string, unknown>;
  display_order: number;
  // Populated only for link_button blocks:
  link_short_code?: string | null;
  link_original_url?: string | null;
  link_title?: string | null;
};

const YT_HOSTS = new Set([
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

/** Detect a supported embed platform from a destination URL. */
export function detectEmbedType(rawUrl: string): EmbedType | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (YT_HOSTS.has(host)) return "youtube";
    if (host === "open.spotify.com") return "spotify";
    if (host === "vimeo.com" || host === "player.vimeo.com") return "vimeo";
    return null;
  } catch {
    return null;
  }
}

/** Build an embed iframe URL for a supported platform, or null. */
export function embedSrcFor(embed: EmbedType, rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (embed === "youtube") {
      const host = u.hostname.toLowerCase().replace(/^www\./, "");
      let id: string | null = null;
      if (host === "youtu.be") {
        id = u.pathname.split("/").filter(Boolean)[0] ?? null;
      } else if (u.pathname.startsWith("/shorts/")) {
        id = u.pathname.split("/")[2] ?? null;
      } else if (u.pathname.startsWith("/embed/")) {
        id = u.pathname.split("/")[2] ?? null;
      } else {
        id = u.searchParams.get("v");
      }
      if (!id) return null;
      return `https://www.youtube.com/embed/${encodeURIComponent(id)}`;
    }
    if (embed === "spotify") {
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length < 2) return null;
      const [kind, id] = parts;
      if (!["track", "playlist", "album", "episode", "show"].includes(kind)) return null;
      return `https://open.spotify.com/embed/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
    }
    if (embed === "vimeo") {
      const parts = u.pathname.split("/").filter(Boolean);
      const id = parts[parts.length - 1];
      if (!id || !/^\d+$/.test(id)) return null;
      return `https://player.vimeo.com/video/${id}`;
    }
    return null;
  } catch {
    return null;
  }
}

/** Suggested aspect-ratio class per embed platform. */
export function embedAspectClass(embed: EmbedType): string {
  if (embed === "spotify") return "aspect-[2/1]";
  return "aspect-video";
}

/** Best display label for a link_button block. */
export function linkButtonLabel(b: BioBlock): string {
  const cfg = b.config as LinkButtonConfig;
  const custom = (cfg.custom_label ?? "").trim();
  if (custom) return custom;
  const title = (b.link_title ?? "").trim();
  if (title) return title;
  const url = b.link_original_url ?? "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url || "Link";
  }
}

/** Social platform metadata: icon + human label. */
export const SOCIAL_PLATFORMS: Array<{
  id: SocialPlatform;
  label: string;
  icon: LucideIcon;
  urlPlaceholder: string;
  inputLabel: string;
}> = [
  { id: "facebook", label: "Facebook", icon: Facebook, urlPlaceholder: "https://facebook.com/yourhandle", inputLabel: "Facebook profile URL" },
  { id: "instagram", label: "Instagram", icon: Instagram, urlPlaceholder: "https://instagram.com/yourhandle", inputLabel: "Instagram profile URL" },
  { id: "twitter", label: "Twitter / X", icon: Twitter, urlPlaceholder: "https://twitter.com/yourhandle", inputLabel: "Twitter / X profile URL" },
  { id: "youtube", label: "YouTube", icon: Youtube, urlPlaceholder: "https://youtube.com/@yourchannel", inputLabel: "YouTube channel URL" },
  { id: "linkedin", label: "LinkedIn", icon: Linkedin, urlPlaceholder: "https://linkedin.com/in/yourhandle", inputLabel: "LinkedIn profile URL" },
  { id: "tiktok", label: "TikTok", icon: Music2, urlPlaceholder: "https://tiktok.com/@yourhandle", inputLabel: "TikTok profile URL" },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, urlPlaceholder: "e.g. 15551234567 (with country code)", inputLabel: "WhatsApp number" },
  { id: "telegram", label: "Telegram", icon: Send, urlPlaceholder: "https://t.me/yourhandle", inputLabel: "Telegram profile URL" },
  { id: "email", label: "Email", icon: Mail, urlPlaceholder: "you@example.com", inputLabel: "Email address" },
  { id: "custom", label: "Custom", icon: LinkIcon, urlPlaceholder: "https://example.com", inputLabel: "Website URL" },
];

export function socialPlatformMeta(p: SocialPlatform) {
  return SOCIAL_PLATFORMS.find((s) => s.id === p) ?? SOCIAL_PLATFORMS[SOCIAL_PLATFORMS.length - 1];
}

/** Build the actual href for a social_link (mailto, wa.me, or direct URL). */
export function socialHref(cfg: SocialLinkConfig): string {
  const raw = (cfg.url ?? "").trim();
  if (!raw) return "#";
  if (cfg.platform === "email") {
    return raw.startsWith("mailto:") ? raw : `mailto:${raw}`;
  }
  if (cfg.platform === "whatsapp") {
    if (/^https?:\/\//i.test(raw)) return raw;
    const digits = raw.replace(/[^\d]/g, "");
    return digits ? `https://wa.me/${digits}` : "#";
  }
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/** Google Maps embed URL without an API key. */
export function mapEmbedSrc(address: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
}

/**
 * Normalize a donation-style username: strip surrounding whitespace,
 * a leading @, and any pasted `ko-fi.com/`, `paypal.me/`, `https://…/`
 * prefix, leaving just the handle.
 */
export function normalizeDonationHandle(raw: string): string {
  let s = (raw ?? "").trim();
  s = s.replace(/^https?:\/\//i, "");
  s = s.replace(/^(www\.)?(ko-fi\.com|paypal\.me|paypal\.com\/paypalme)\//i, "");
  s = s.replace(/^@/, "");
  s = s.split(/[/?#]/)[0];
  return s;
}

/** Validate a donation username: 1–64 chars, letters/digits/`_.-` only. */
export function isValidDonationHandle(raw: string): boolean {
  return /^[A-Za-z0-9_.-]{1,64}$/.test(raw);
}

export function kofiHref(username: string): string {
  return `https://ko-fi.com/${encodeURIComponent(username)}`;
}

export function paypalHref(username: string): string {
  return `https://paypal.me/${encodeURIComponent(username)}`;
}

