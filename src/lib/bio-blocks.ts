// Shared types and helpers for the bio-page block system.
// Public consumers (bio page + editor preview) render from these types.

export type BlockType = "link_button" | "heading" | "paragraph";

export type EmbedType = "youtube" | "spotify" | "vimeo";

export type LinkButtonConfig = {
  link_id?: string | null;
  custom_label?: string | null;
  embed_type?: EmbedType | null;
};

export type TextBlockConfig = {
  text?: string | null;
};

/** Fully-hydrated block used by both editor preview and public renderer. */
export type BioBlock = {
  id: string;
  type: BlockType;
  config: LinkButtonConfig | TextBlockConfig | Record<string, unknown>;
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
      // Path like /track/{id}, /playlist/{id}, /album/{id}, /episode/{id}, /show/{id}
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length < 2) return null;
      const [kind, id] = parts;
      if (!["track", "playlist", "album", "episode", "show"].includes(kind)) return null;
      return `https://open.spotify.com/embed/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`;
    }
    if (embed === "vimeo") {
      // https://vimeo.com/{id} or https://player.vimeo.com/video/{id}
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
