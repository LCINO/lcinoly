import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight, Coffee, ExternalLink, HandCoins, Loader2, Mail, Rss, Share2, Youtube } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import {
  type BioBlock,
  type LinkButtonConfig,
  type TextBlockConfig,
  type SocialLinkConfig,
  type ImageGalleryConfig,
  type MapAddressConfig,
  type EmbedCodeConfig,
  type KofiDonationConfig,
  type PaypalDonationConfig,
  type EmailCaptureConfig,
  type RssFeedConfig,
  type YoutubeVideosConfig,
  EMBED_DEFAULT_HEIGHT,
  EMBED_MIN_HEIGHT,
  EMBED_MAX_HEIGHT,
  KOFI_DEFAULT_LABEL,
  PAYPAL_DEFAULT_LABEL,
  EMAIL_CAPTURE_DEFAULT_HEADING,
  EMAIL_CAPTURE_DEFAULT_BUTTON,
  embedSrcFor,
  embedAspectClass,
  linkButtonLabel,
  socialPlatformMeta,
  socialHref,
  mapEmbedSrc,
  isValidDonationHandle,
  kofiHref,
  paypalHref,
} from "@/lib/bio-blocks";
import { SOCIAL_BRAND_COLORS, BRAND_COLORS, pickReadableForeground, pickReadableBrandOn, type BrandHoverStyle } from "@/lib/brand-colors";

export type BioViewData = {
  display_name: string | null;
  avatar_url: string | null;
  bio_text: string | null;
  username: string;
  theme_preset?: string | null;
  background_color?: string | null;
  gradient_color?: string | null;
  background_image_url?: string | null;
  text_color?: string | null;
  font_family?: string | null;
  display_template?: string | null;
  show_cookie_consent?: boolean | null;
  show_adult_warning?: boolean | null;
  show_verified_icon?: boolean | null;
  show_share_button?: boolean | null;
  show_header?: boolean | null;
  show_footer?: boolean | null;
  brand_hover_enabled?: boolean | null;
  brand_hover_style?: BrandHoverStyle | string | null;
};

type Props = {
  profile: BioViewData;
  blocks: BioBlock[];
  /** When true, disables click-through, view logging, and interstitials. */
  previewMode?: boolean;
  scale?: number;
  /** Editor-driven highlight: outlines and identifies the matching block. */
  highlightedBlockId?: string | null;
  /** Cached brand colors keyed by domain, for generic link_button blocks. */
  domainColors?: Record<string, string>;
};


function bgStyle(p: BioViewData): React.CSSProperties {
  const bg = p.background_color || "#FFFFFF";
  const grad = p.gradient_color;
  const layers: string[] = [];
  if (p.background_image_url) {
    layers.push(`url(${JSON.stringify(p.background_image_url)}) center/cover no-repeat`);
  }
  if (grad) {
    layers.push(`linear-gradient(160deg, ${bg}, ${grad})`);
  } else {
    layers.push(bg);
  }
  return {
    background: layers.join(", "),
    color: p.text_color || "#000000",
    fontFamily: p.font_family ? `"${p.font_family}", system-ui, sans-serif` : undefined,
    minHeight: "100%",
  };
}

const GLASS =
  "backdrop-blur-md bg-white/15 border border-white/25 shadow-[0_4px_20px_-6px_rgba(0,0,0,0.25)] transition duration-200 hover:bg-white/25 hover:scale-[1.02] hover:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.35)] active:scale-[0.98]";
const AVATAR_RING = "ring-2 ring-white/50 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.4)]";

export function BioPageView({ profile, blocks, previewMode = false, scale, highlightedBlockId, domainColors }: Props) {
  const [adultAccepted, setAdultAccepted] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const template = profile.display_template || "centered";
  const showVerified = !!profile.show_verified_icon;
  const showShare = profile.show_share_button !== false;
  // Derive hover style, migrating legacy boolean when needed.
  const brandHoverStyle: BrandHoverStyle = (() => {
    const s = profile.brand_hover_style;
    if (s === "none" || s === "background_fill" || s === "element_color") return s;
    if (profile.brand_hover_enabled === false) return "none";
    return "background_fill";
  })();
  const hasBgImage = !!profile.background_image_url;
  const initial = (profile.display_name || profile.username || "?").slice(0, 1).toUpperCase();

  /** Merge brand-hover className+CSS vars onto a block per the page style. */
  function brandHover(brand: string | null): { className: string; style: React.CSSProperties } {
    if (brandHoverStyle === "none" || !brand) return { className: "", style: {} };
    if (brandHoverStyle === "element_color") {
      const readable = pickReadableBrandOn(brand, profile.background_color ?? "#FFFFFF");
      return {
        className: "brand-hover-outline",
        style: {
          ["--brand" as string]: brand,
          ["--brand-el" as string]: readable,
        } as React.CSSProperties,
      };
    }
    return {
      className: "brand-hover-fill",
      style: {
        ["--brand" as string]: brand,
        ["--brand-fg" as string]: pickReadableForeground(brand),
      } as React.CSSProperties,
    };
  }

  /** Look up a brand color for a link_button's destination domain. */
  function domainBrandFor(url: string | null | undefined): string | null {
    if (!url || !domainColors) return null;
    try {
      const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname
        .toLowerCase()
        .replace(/^www\./, "");
      return domainColors[host] ?? null;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (previewMode) return;
    try {
      if (sessionStorage.getItem(`bio-cookies-${profile.username}`) === "1") {
        setCookieDismissed(true);
      }
    } catch {
      /* ignore */
    }
  }, [profile.username, previewMode]);

  const suppressPageBgImage = template === "banner";
  const style = useMemo(
    () => bgStyle(suppressPageBgImage ? { ...profile, background_image_url: null } : profile),
    [profile, suppressPageBgImage],
  );
  const textShadow: React.CSSProperties = hasBgImage
    ? { textShadow: "0 1px 3px rgba(0,0,0,0.45)" }
    : {};

  async function onShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = profile.display_name || `@${profile.username}`;
    try {
      if (typeof navigator !== "undefined" && "share" in navigator) {
        await (navigator as Navigator).share({ title, url });
        return;
      }
    } catch {
      /* fall through */
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch {
      toast.error("Could not copy link");
    }
  }

  function dismissCookies() {
    setCookieDismissed(true);
    try {
      sessionStorage.setItem(`bio-cookies-${profile.username}`, "1");
    } catch {
      /* ignore */
    }
  }

  const showAdultGate = !previewMode && !!profile.show_adult_warning && !adultAccepted;

  const shortHref = (code: string | null | undefined) =>
    previewMode || !code ? undefined : `/${encodeURIComponent(code)}`;
  const linkClick = previewMode ? (e: React.MouseEvent) => e.preventDefault() : undefined;

  function ProfileHeader({ compact = false }: { compact?: boolean }) {
    return (
      <div className={compact ? "flex items-center gap-4" : "flex flex-col items-center text-center"}>
        <Avatar className={`${compact ? "h-16 w-16" : "h-24 w-24"} ${AVATAR_RING}`}>
          <AvatarImage
            src={profile.avatar_url ?? undefined}
            alt={profile.display_name ?? profile.username}
            className="object-cover"
          />
          <AvatarFallback className={compact ? "" : "text-2xl"}>{initial}</AvatarFallback>
        </Avatar>
        <div className={compact ? "min-w-0" : "mt-5"}>
          <h1
            className={`flex ${compact ? "" : "justify-center"} items-center gap-1.5 ${compact ? "text-lg" : "text-2xl"} font-semibold tracking-tight`}
            style={textShadow}
          >
            <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
            {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white shrink-0" />}
          </h1>
          <p className="mt-1 text-sm opacity-75" style={textShadow}>@{profile.username}</p>
          {profile.bio_text && !compact && (
            <p className="mt-4 text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
              {profile.bio_text}
            </p>
          )}
        </div>
      </div>
    );
  }

  /** A pill/circle icon button rendering a single social_link block. */
  function SocialIcon({ block }: { block: BioBlock }) {
    const cfg = block.config as SocialLinkConfig;
    const meta = socialPlatformMeta(cfg.platform);
    const Icon = meta.icon;
    const href = socialHref(cfg);
    const label =
      cfg.platform === "custom"
        ? (cfg.custom_icon_label ?? "").trim() || meta.label
        : meta.label;
    const bh = brandHover(SOCIAL_BRAND_COLORS[cfg.platform] ?? null);
    return (
      <a
        href={previewMode ? undefined : href}
        onClick={linkClick}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        title={label}
        className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${GLASS} ${bh.className}`}
        style={{ ...textShadow, ...bh.style }}
      >
        <Icon className="h-5 w-5" />
      </a>
    );
  }

  function SocialRow({ items }: { items: BioBlock[] }) {
    const visible = items.filter((b) => ((b.config as SocialLinkConfig).url ?? "").trim().length > 0);
    if (visible.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        {visible.map((b) => (
          <SocialIcon key={b.id} block={b} />
        ))}
      </div>
    );
  }

  function GalleryView({ block }: { block: BioBlock }) {
    const cfg = block.config as ImageGalleryConfig;
    const urls = (cfg.image_urls ?? []).filter((u) => typeof u === "string" && u.trim().length > 0);
    const [api, setApi] = useState<CarouselApi | null>(null);
    const [selected, setSelected] = useState(0);
    useEffect(() => {
      if (!api) return;
      const onSel = () => setSelected(api.selectedScrollSnap());
      onSel();
      api.on("select", onSel);
      api.on("reInit", onSel);
      return () => {
        api.off("select", onSel);
        api.off("reInit", onSel);
      };
    }, [api]);
    if (urls.length === 0) return null;
    return (
      <div className="w-full">
        <Carousel setApi={setApi} opts={{ loop: urls.length > 1 }} className="w-full">
          <CarouselContent>
            {urls.map((url, i) => (
              <CarouselItem key={`${url}-${i}`}>
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/25 bg-black/10">
                  <img
                    src={url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {urls.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => api?.scrollPrev()}
                className="absolute left-2 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm transition hover:bg-black/70 sm:inline-flex"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => api?.scrollNext()}
                className="absolute right-2 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm transition hover:bg-black/70 sm:inline-flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </Carousel>
        {urls.length > 1 && (
          <div className="mt-2 flex items-center justify-center gap-1.5">
            {urls.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to image ${i + 1}`}
                onClick={() => api?.scrollTo(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === selected ? "w-5 bg-current opacity-90" : "w-1.5 bg-current opacity-40"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  function MapView({ block }: { block: BioBlock }) {
    const cfg = block.config as MapAddressConfig;
    const address = (cfg.address ?? "").trim();
    if (!address) return null;
    const label = (cfg.label ?? "").trim();
    return (
      <div className={`overflow-hidden rounded-2xl ${GLASS} !hover:scale-100`}>
        {label && (
          <div className="border-b border-white/20 px-4 py-2 text-sm font-medium" style={textShadow}>
            {label}
          </div>
        )}
        <iframe
          src={mapEmbedSrc(address)}
          title={label || address}
          className="block w-full border-0"
          style={{ height: 250 }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    );
  }

  function EmailCaptureView({ block }: { block: BioBlock }) {
    const cfg = block.config as EmailCaptureConfig;
    const heading = (cfg.heading ?? "").trim() || EMAIL_CAPTURE_DEFAULT_HEADING;
    const btnLabel = (cfg.button_label ?? "").trim() || EMAIL_CAPTURE_DEFAULT_BUTTON;
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
    const [error, setError] = useState<string | null>(null);

    async function submit(e: React.FormEvent) {
      e.preventDefault();
      if (previewMode) return;
      setError(null);
      const val = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setError("Please enter a valid email address.");
        return;
      }
      setStatus("loading");
      let ipHash: string | null = null;
      try {
        // Non-secure per-visitor identifier for rate limiting.
        const key = `bio-visitor-hash`;
        let v = localStorage.getItem(key);
        if (!v) {
          v = Math.random().toString(36).slice(2) + Date.now().toString(36);
          localStorage.setItem(key, v);
        }
        ipHash = v;
      } catch {
        /* ignore */
      }
      const { data, error: rpcErr } = await supabase.rpc("subscribe_bio_page", {
        _username: profile.username,
        _email: val,
        _ip_hash: ipHash ?? undefined,
      });
      if (rpcErr) {
        setStatus("idle");
        setError("Could not subscribe. Try again in a moment.");
        return;
      }
      const result = data as string | null;
      if (result === "ok") {
        setStatus("success");
        return;
      }
      setStatus("idle");
      if (result === "invalid_email") setError("Please enter a valid email address.");
      else if (result === "already_subscribed") setError("You're already subscribed.");
      else if (result === "rate_limited") setError("Too many attempts. Try again later.");
      else setError("Could not subscribe. Try again in a moment.");
    }

    return (
      <div className={`w-full rounded-2xl p-5 ${GLASS} !hover:scale-100 !hover:bg-white/15`}>
        <div className="flex items-center gap-2" style={textShadow}>
          <Mail className="h-4 w-4 opacity-80" />
          <h3 className="text-sm font-semibold">{heading}</h3>
        </div>
        {status === "success" ? (
          <p className="mt-3 text-sm opacity-90" style={textShadow}>
            Thanks for subscribing!
          </p>
        ) : (
          <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === "loading" || previewMode}
              className="bg-white/70 text-black placeholder:text-black/50 border-white/40"
            />
            <Button
              type="submit"
              disabled={status === "loading" || previewMode}
              className="shrink-0"
            >
              {status === "loading" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {btnLabel}
            </Button>
          </form>
        )}
        {error && (
          <p className="mt-2 text-xs text-red-200" style={textShadow}>{error}</p>
        )}
      </div>
    );
  }

  function RssFeedView({ block }: { block: BioBlock }) {
    const cfg = block.config as RssFeedConfig;
    const feedUrl = (cfg.feed_url ?? "").trim();
    const heading = (cfg.heading ?? "").trim();
    const [items, setItems] = useState<Array<{ title: string; link: string; pubDate: string; description: string }>>([]);
    const [state, setState] = useState<"loading" | "ok" | "error" | "empty">("loading");

    useEffect(() => {
      if (!feedUrl) { setState("empty"); return; }
      if (previewMode) { setState("empty"); return; }
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase.functions.invoke("fetch-rss-feed", {
          body: { feed_url: feedUrl },
        });
        if (cancelled) return;
        if (error) { setState("error"); return; }
        const list = (data as { items?: typeof items })?.items ?? [];
        if (list.length === 0) { setState("empty"); return; }
        setItems(list);
        setState("ok");
      })();
      return () => { cancelled = true; };
    }, [feedUrl]);

    const fmt = (raw: string) => {
      const t = raw ? new Date(raw) : null;
      if (!t || isNaN(t.getTime())) return "";
      return t.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    };

    const bh = brandHover(BRAND_COLORS.rss);
    return (
      <div className={`w-full rounded-2xl p-4 ${GLASS} !hover:scale-100 !hover:bg-white/15 ${bh.className}`} style={bh.style}>
        <div className="mb-2 flex items-center gap-2" style={textShadow}>
          <Rss className="h-4 w-4 opacity-80" />
          <h3 className="text-sm font-semibold">{heading || "Latest posts"}</h3>
        </div>
        {previewMode ? (
          <p className="text-xs opacity-70" style={textShadow}>Preview — feed items load on your live page.</p>
        ) : state === "loading" ? (
          <div className="flex items-center gap-2 text-xs opacity-80" style={textShadow}>
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading feed…
          </div>
        ) : state === "error" ? (
          <p className="text-xs opacity-70" style={textShadow}>Couldn't load feed right now.</p>
        ) : state === "empty" ? (
          <p className="text-xs opacity-70" style={textShadow}>No items to show.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((it, i) => (
              <li key={`${it.link}-${i}`} className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 transition hover:bg-white/20">
                <a
                  href={it.link || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                  style={textShadow}
                >
                  <p className="text-sm font-medium leading-snug line-clamp-2">{it.title || it.link}</p>
                  {it.description && (
                    <p className="mt-0.5 line-clamp-2 text-xs opacity-80">{it.description}</p>
                  )}
                  {it.pubDate && (
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide opacity-60">{fmt(it.pubDate)}</p>
                  )}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function YoutubeVideosView({ block }: { block: BioBlock }) {
    const cfg = block.config as YoutubeVideosConfig;
    const channel = (cfg.channel_id_or_handle ?? "").trim();
    const heading = (cfg.heading ?? "").trim();
    const [videos, setVideos] = useState<Array<{ videoId: string; title: string; thumbnailUrl: string; publishedAt: string }>>([]);
    const [state, setState] = useState<"loading" | "ok" | "error" | "empty">("loading");
    const [errorCode, setErrorCode] = useState<string | null>(null);

    useEffect(() => {
      if (!channel) { setState("empty"); return; }
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase.functions.invoke("fetch-youtube-videos", {
          body: { channel },
        });
        if (cancelled) return;
        if (error) { setErrorCode("fetch_failed"); setState("error"); return; }
        const payload = data as { videos?: typeof videos; error?: string | null } | null;
        const list = payload?.videos ?? [];
        const errCode = payload?.error ?? null;
        if (errCode) { setErrorCode(errCode); setState("error"); return; }
        if (list.length === 0) { setState("empty"); return; }
        setVideos(list);
        setState("ok");
      })();
      return () => { cancelled = true; };
    }, [channel]);

    const bh = brandHover(BRAND_COLORS.youtube);

    // In the editor preview, surface specific errors so the page owner can self-diagnose.
    // On the public page, keep the generic empty state (fail-open).
    const editorErrorMessage = (code: string | null): string => {
      switch (code) {
        case "missing_api_key": return "YouTube API key not configured.";
        case "channel_not_found": return "Channel not found — check the URL or handle.";
        case "invalid_input": return "Invalid channel input.";
        case "fetch_failed": return "Failed to fetch videos from YouTube.";
        case "server_error": return "YouTube service error.";
        default: return "Couldn't load videos.";
      }
    };

    return (
      <div className={`w-full rounded-2xl p-4 ${GLASS} !hover:scale-100 !hover:bg-white/15 ${bh.className}`} style={bh.style}>
        <div className="mb-3 flex items-center gap-2" style={textShadow}>
          <Youtube className="h-4 w-4 opacity-80" />
          <h3 className="text-sm font-semibold">{heading || "Latest videos"}</h3>
        </div>
        {state === "loading" ? (
          <div className="flex items-center gap-2 text-xs opacity-80" style={textShadow}>
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading videos…
          </div>
        ) : state === "error" ? (
          previewMode ? (
            <p className="text-xs opacity-90 rounded-md bg-amber-500/20 border border-amber-400/40 px-2 py-1.5" style={textShadow}>
              {editorErrorMessage(errorCode)}
            </p>
          ) : (
            <p className="text-xs opacity-70" style={textShadow}>No videos to show.</p>
          )
        ) : state === "empty" ? (
          <p className="text-xs opacity-70" style={textShadow}>No videos to show.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {videos.map((v) => (
              <a
                key={v.videoId}
                href={`https://www.youtube.com/watch?v=${encodeURIComponent(v.videoId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group block overflow-hidden rounded-lg border border-white/20 bg-black/20 transition hover:bg-white/10"
                style={textShadow}
                onClick={previewMode ? (e) => e.preventDefault() : undefined}
              >
                <div className="aspect-video w-full overflow-hidden">
                  <img
                    src={v.thumbnailUrl}
                    alt=""
                    className="h-full w-full object-cover transition group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <p className="line-clamp-2 px-2 py-1.5 text-[11px] font-medium leading-snug">
                  {v.title}
                </p>
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }


  /** Render a single content block. `variant` controls link-button styling. */
  function BlockView({
    block,
    variant,
  }: {
    block: BioBlock;
    variant: "button" | "grid" | "stack" | "minimal-text";
  }) {
    if (block.type === "heading") {
      const text = ((block.config as TextBlockConfig).text ?? "").trim();
      if (!text) return null;
      return (
        <h2 className="text-lg font-semibold tracking-tight" style={textShadow}>
          {text}
        </h2>
      );
    }
    if (block.type === "paragraph") {
      const text = ((block.config as TextBlockConfig).text ?? "").trim();
      if (!text) return null;
      return (
        <p className="text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
          {text}
        </p>
      );
    }
    if (block.type === "image_gallery") {
      return <GalleryView block={block} />;
    }
    if (block.type === "map_address") {
      return <MapView block={block} />;
    }
    if (block.type === "social_link") {
      // social_link is rendered inside a SocialRow — this fallback path
      // (used only if not grouped) still renders a single icon.
      return <SocialRow items={[block]} />;
    }
    if (block.type === "email_capture") {
      return <EmailCaptureView block={block} />;
    }
    if (block.type === "rss_feed") {
      return <RssFeedView block={block} />;
    }
    if (block.type === "youtube_videos") {
      return <YoutubeVideosView block={block} />;
    }
    if (block.type === "embed_code") {
      const cfg = block.config as EmbedCodeConfig;
      const html = (cfg.html ?? "").trim();
      if (!html) return null;
      const rawH = typeof cfg.height === "number" ? cfg.height : EMBED_DEFAULT_HEIGHT;
      const h = Math.max(EMBED_MIN_HEIGHT, Math.min(EMBED_MAX_HEIGHT, rawH || EMBED_DEFAULT_HEIGHT));
      // Wrap the pasted markup in a minimal HTML doc so pasted <script>
      // tags execute inside the iframe (never in the parent page).
      const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base target="_blank"><style>html,body{margin:0;padding:0;background:transparent;color:inherit;font-family:system-ui,sans-serif}body{overflow:auto}img,iframe,video{max-width:100%}</style></head><body>${html}</body></html>`;
      return (
        <div className="w-full overflow-hidden rounded-2xl border border-white/25 bg-black/10 backdrop-blur-md shadow-[0_4px_20px_-6px_rgba(0,0,0,0.25)]">
          <iframe
            srcDoc={srcDoc}
            title="Embedded content"
            className="block w-full border-0"
            style={{ height: h }}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      );
    }
    if (block.type === "kofi_donation" || block.type === "paypal_donation") {
      const isKofi = block.type === "kofi_donation";
      const cfg = block.config as KofiDonationConfig | PaypalDonationConfig;
      const handle = isKofi
        ? (cfg as KofiDonationConfig).kofi_username
        : (cfg as PaypalDonationConfig).paypal_username;
      const clean = (handle ?? "").trim();
      if (!isValidDonationHandle(clean)) return null;
      const href = previewMode ? undefined : isKofi ? kofiHref(clean) : paypalHref(clean);
      const defaultLabel = isKofi ? KOFI_DEFAULT_LABEL : PAYPAL_DEFAULT_LABEL;
      const label = (cfg.button_label ?? "").trim() || defaultLabel;
      const Icon = isKofi ? Coffee : HandCoins;
      const bh = brandHover(isKofi ? BRAND_COLORS.kofi : BRAND_COLORS.paypal);

      if (variant === "grid") {
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={linkClick}
            className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-sm font-medium ${GLASS} ${bh.className}`}
            style={{ ...textShadow, ...bh.style }}
          >
            <Icon className="h-5 w-5 opacity-80" />
            <span className="line-clamp-2 leading-tight">{label}</span>
          </a>
        );
      }
      if (variant === "minimal-text") {
        return (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={linkClick}
            className={`group inline-flex items-center gap-1.5 rounded-md px-1 text-sm underline underline-offset-4 decoration-current/40 hover:decoration-current transition ${bh.className}`}
            style={{ ...textShadow, ...bh.style }}
          >
            <Icon className="h-4 w-4 opacity-70" />
            <span>{label}</span>
          </a>
        );
      }
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={linkClick}
          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-sm font-medium ${GLASS} ${bh.className}`}
          style={{ ...textShadow, ...bh.style }}
        >
          <span className="flex items-center gap-2.5">
            <Icon className="h-4 w-4 shrink-0 opacity-80" />
            <span className="flex-1 truncate">{label}</span>
          </span>
          <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
        </a>
      );
    }
    if (block.type === "link_button") {
      const cfg = block.config as LinkButtonConfig;
      const label = linkButtonLabel(block);
      const href = shortHref(block.link_short_code);
      // Missing link_id or link expired/inactive — hide silently.
      if (!block.link_short_code) return null;

      const embed = cfg.embed_type ?? null;
      if (embed) {
        const src = embedSrcFor(embed, block.link_original_url ?? "");
        if (src) {
          return (
            <div className="relative w-full overflow-hidden rounded-2xl border border-white/25 bg-black/20 backdrop-blur-md shadow-[0_4px_20px_-6px_rgba(0,0,0,0.25)]">
              <div className={embedAspectClass(embed)}>
                <iframe
                  src={src}
                  title={label}
                  className="h-full w-full"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; fullscreen"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              </div>
              <a
                href={href}
                onClick={linkClick}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
                aria-label={`Open ${label}`}
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        }
      }

      const linkBrand = domainBrandFor(block.link_original_url);
      const lbh = brandHover(linkBrand);

      if (variant === "grid") {
        return (
          <a
            href={href}
            onClick={linkClick}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-sm font-medium ${GLASS} ${lbh.className}`}
            style={{ ...textShadow, ...lbh.style }}
          >
            <ExternalLink className="h-5 w-5 opacity-80" />
            <span className="line-clamp-2 leading-tight">{label}</span>
          </a>
        );
      }
      if (variant === "minimal-text") {
        return (
          <a
            href={href}
            onClick={linkClick}
            target="_blank"
            rel="noopener noreferrer"
            className={`group inline-flex items-center gap-1.5 text-sm underline underline-offset-4 decoration-current/40 hover:decoration-current transition ${lbh.className}`}
            style={{ ...textShadow, ...lbh.style }}
          >
            <span>{label}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100 transition" />
          </a>
        );
      }
      // "button" and "stack" share styling; stack container adds overlap.
      return (
        <a
          href={href}
          onClick={linkClick}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-sm font-medium ${GLASS} ${lbh.className}`}
          style={{ ...textShadow, ...lbh.style }}
        >
          <span className="flex-1 truncate">{label}</span>
          <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
        </a>
      );
    }
    return null;
  }

  /**
   * Group consecutive social_link blocks so they render as a single icon row,
   * matching the common social-icons pattern.
   */
  type StreamItem = { kind: "block"; block: BioBlock } | { kind: "socials"; items: BioBlock[]; key: string };
  function groupStream(list: BioBlock[]): StreamItem[] {
    const out: StreamItem[] = [];
    let bucket: BioBlock[] = [];
    const flush = () => {
      if (bucket.length === 0) return;
      out.push({ kind: "socials", items: bucket, key: `socials-${bucket[0].id}` });
      bucket = [];
    };
    for (const b of list) {
      if (b.type === "social_link") {
        bucket.push(b);
      } else {
        flush();
        out.push({ kind: "block", block: b });
      }
    }
    flush();
    return out;
  }

  function wrapBlock(id: string, node: React.ReactNode, extraClass = ""): React.ReactNode {
    const ring =
      highlightedBlockId === id
        ? "ring-2 ring-primary ring-offset-2 ring-offset-transparent"
        : "";
    return (
      <div
        key={id}
        data-block-id={id}
        className={`rounded-2xl transition-shadow ${ring} ${extraClass}`.trim()}
      >
        {node}
      </div>
    );
  }

  function BlockStream({
    variant,
    gridFor,
  }: {
    variant: "button" | "grid" | "stack" | "minimal-text";
    gridFor?: BioBlock[];
  }) {
    // For the "grid" template, group consecutive link_buttons into 2-column
    // grids; heading/paragraph blocks break the grid.
    if (variant === "grid" && gridFor) {
      const out: React.ReactNode[] = [];
      let cluster: BioBlock[] = [];
      const flush = () => {
        if (cluster.length === 0) return;
        out.push(
          <div key={`grid-${out.length}`} className="grid grid-cols-2 gap-3">
            {cluster.map((b) =>
              wrapBlock(b.id, <BlockView block={b} variant="grid" />),
            )}
          </div>,
        );
        cluster = [];
      };
      let socialBucket: BioBlock[] = [];
      const flushSocial = () => {
        if (socialBucket.length === 0) return;
        out.push(
          wrapBlock(socialBucket[0].id, <SocialRow items={socialBucket} />),
        );
        socialBucket = [];
      };
      for (const b of gridFor) {
        if (b.type === "link_button") {
          flushSocial();
          cluster.push(b);
        } else if (b.type === "social_link") {
          flush();
          socialBucket.push(b);
        } else {
          flush();
          flushSocial();
          out.push(wrapBlock(b.id, <BlockView block={b} variant="grid" />));
        }
      }
      flush();
      flushSocial();
      return <div className="space-y-4">{out}</div>;
    }

    if (variant === "stack") {
      // Stack template: link buttons overlap slightly; text blocks reset the stack.
      const nodes: React.ReactNode[] = [];
      let linkIndex = 0;
      const items = groupStream(blocks);
      for (const it of items) {
        if (it.kind === "socials") {
          linkIndex = 0;
          nodes.push(
            <div key={it.key} className="mt-4">
              {wrapBlock(it.items[0].id, <SocialRow items={it.items} />)}
            </div>,
          );
          continue;
        }
        const b = it.block;
        if (b.type === "link_button") {
          const overlap = linkIndex > 0 ? -12 : 0;
          nodes.push(
            <div
              key={b.id}
              style={{ marginTop: overlap, zIndex: 1000 - linkIndex, position: "relative" }}
            >
              {wrapBlock(b.id, <BlockView block={b} variant="stack" />)}
            </div>,
          );
          linkIndex++;
        } else {
          linkIndex = 0;
          nodes.push(
            <div key={b.id} className="mt-4">
              {wrapBlock(b.id, <BlockView block={b} variant="stack" />)}
            </div>,
          );
        }
      }
      return <div>{nodes}</div>;
    }

    if (variant === "minimal-text") {
      const items = groupStream(blocks);
      return (
        <div className="space-y-4">
          {items.map((it) =>
            it.kind === "socials"
              ? wrapBlock(it.items[0].id, <SocialRow items={it.items} />)
              : wrapBlock(it.block.id, <BlockView block={it.block} variant="minimal-text" />),
          )}
        </div>
      );
    }

    // default: "button"
    const items = groupStream(blocks);
    return (
      <div className="space-y-3">
        {items.map((it) =>
          it.kind === "socials"
            ? wrapBlock(it.items[0].id, <SocialRow items={it.items} />)
            : wrapBlock(it.block.id, <BlockView block={it.block} variant="button" />),
        )}
      </div>
    );

  }


  function renderTemplate() {
    if (template === "list") {
      return (
        <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:py-16 space-y-8">
          <ProfileHeader compact />
          {profile.bio_text && (
            <p className="text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
              {profile.bio_text}
            </p>
          )}
          <BlockStream variant="button" />
        </div>
      );
    }

    if (template === "grid") {
      return (
        <div className="mx-auto w-full max-w-[560px] px-5 py-12 sm:py-16 space-y-10">
          <ProfileHeader />
          <BlockStream variant="grid" gridFor={blocks} />
        </div>
      );
    }

    if (template === "card-stack") {
      return (
        <div className="mx-auto w-full max-w-[480px] px-5 py-12 sm:py-16 space-y-10">
          <div className={`rounded-3xl p-6 ${GLASS} !bg-white/25 hover:!scale-100`}>
            <ProfileHeader />
          </div>
          <BlockStream variant="stack" />
        </div>
      );
    }

    if (template === "minimal") {
      return (
        <div className="mx-auto w-full max-w-[440px] px-5 py-14 sm:py-20 space-y-10">
          <div>
            <h1 className="flex items-center gap-1.5 text-base font-medium tracking-tight" style={textShadow}>
              <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
              {showVerified && <BadgeCheck className="h-4 w-4 fill-sky-500 text-white shrink-0" />}
            </h1>
            {profile.bio_text && (
              <p className="mt-3 text-sm whitespace-pre-line opacity-80 leading-relaxed" style={textShadow}>
                {profile.bio_text}
              </p>
            )}
          </div>
          <BlockStream variant="minimal-text" />
        </div>
      );
    }

    if (template === "profile-card") {
      return (
        <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:py-16 space-y-8">
          <div className={`rounded-3xl p-5 ${GLASS} !bg-white/25 hover:!scale-100`}>
            <div className="flex items-start gap-4">
              <Avatar className={`h-20 w-20 shrink-0 ${AVATAR_RING}`}>
                <AvatarImage
                  src={profile.avatar_url ?? undefined}
                  alt={profile.display_name ?? profile.username}
                  className="object-cover"
                />
                <AvatarFallback className="text-xl">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h1
                  className="flex items-center gap-1.5 text-xl font-semibold tracking-tight"
                  style={textShadow}
                >
                  <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
                  {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white shrink-0" />}
                </h1>
                <p className="mt-0.5 text-sm opacity-75" style={textShadow}>@{profile.username}</p>
                {profile.bio_text && (
                  <p className="mt-2 text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
                    {profile.bio_text}
                  </p>
                )}
              </div>
            </div>
          </div>
          <BlockStream variant="button" />
        </div>
      );
    }

    if (template === "banner") {
      const bannerBg = profile.background_image_url
        ? `url(${JSON.stringify(profile.background_image_url)}) center/cover no-repeat`
        : profile.gradient_color
          ? `linear-gradient(160deg, ${profile.background_color || "#334155"}, ${profile.gradient_color})`
          : profile.background_color || "#334155";
      return (
        <div className="w-full">
          <div
            className="relative w-full"
            style={{ height: "30vh", minHeight: 180, background: bannerBg }}
          >
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-transparent to-black/25" />
            <div className="absolute left-1/2 -bottom-12 -translate-x-1/2">
              <Avatar className={`h-24 w-24 ${AVATAR_RING}`}>
                <AvatarImage
                  src={profile.avatar_url ?? undefined}
                  alt={profile.display_name ?? profile.username}
                  className="object-cover"
                />
                <AvatarFallback className="text-2xl">{initial}</AvatarFallback>
              </Avatar>
            </div>
          </div>
          <div className="mx-auto w-full max-w-[520px] px-5 pt-16 pb-12 sm:pb-16 space-y-6 text-center">
            <div>
              <h1 className="flex justify-center items-center gap-1.5 text-2xl font-semibold tracking-tight" style={textShadow}>
                <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
                {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white shrink-0" />}
              </h1>
              <p className="mt-1 text-sm opacity-75" style={textShadow}>@{profile.username}</p>
              {profile.bio_text && (
                <p className="mt-3 text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
                  {profile.bio_text}
                </p>
              )}
            </div>
            <BlockStream variant="button" />
          </div>
        </div>
      );
    }

    if (template === "split") {
      return (
        <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:py-16">
          <div className="grid gap-8 md:grid-cols-2 md:gap-10 md:items-start">
            <div className="md:sticky md:top-8">
              <ProfileHeader />
            </div>
            <div>
              <BlockStream variant="button" />
            </div>
          </div>
        </div>
      );
    }

    if (template === "bento") {
      const spanFor = (b: BioBlock): string => {
        switch (b.type) {
          case "heading":
          case "paragraph":
            return "col-span-2 md:col-span-4";
          case "image_gallery":
            return "col-span-2 md:col-span-2 row-span-2";
          case "embed_code":
          case "map_address":
          case "youtube_videos":
          case "rss_feed":
          case "email_capture":
            return "col-span-2 md:col-span-2";
          case "social_link":
          case "link_button":
          case "kofi_donation":
          case "paypal_donation":
          default:
            return "col-span-1";
        }
      };
      return (
        <div className="mx-auto w-full max-w-[720px] px-5 py-12 sm:py-16 space-y-8">
          <ProfileHeader />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 auto-rows-[minmax(110px,auto)]">
            {blocks.map((b) => (
              <div key={b.id} className={spanFor(b)}>
                {wrapBlock(b.id, <BlockView block={b} variant="grid" />)}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (template === "tabs") {
      const headingIdxs: number[] = [];
      blocks.forEach((b, i) => {
        if (b.type === "heading" && ((b.config as TextBlockConfig).text ?? "").trim()) {
          headingIdxs.push(i);
        }
      });
      if (headingIdxs.length < 2) {
        return (
          <div className="mx-auto w-full max-w-[480px] px-5 py-12 sm:py-16 space-y-10">
            <ProfileHeader />
            <BlockStream variant="button" />
          </div>
        );
      }
      const sections = headingIdxs.map((start, i) => {
        const end = headingIdxs[i + 1] ?? blocks.length;
        const head = blocks[start];
        const body = blocks.slice(start + 1, end);
        return {
          label: ((head.config as TextBlockConfig).text ?? "").trim() || `Section ${i + 1}`,
          body,
        };
      });
      const idx = Math.min(activeTab, sections.length - 1);
      return (
        <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:py-16 space-y-8">
          <ProfileHeader />
          <div className="flex flex-wrap items-center justify-center gap-2">
            {sections.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveTab(i)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  i === idx
                    ? "bg-white/30 border border-white/40"
                    : "bg-white/10 border border-white/20 hover:bg-white/20"
                }`}
                style={textShadow}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {(() => {
              const items = groupStream(sections[idx].body);
              return items.map((it) =>
                it.kind === "socials"
                  ? wrapBlock(it.items[0].id, <SocialRow items={it.items} />)
                  : wrapBlock(it.block.id, <BlockView block={it.block} variant="button" />),
              );
            })()}
          </div>
        </div>
      );
    }

    if (template === "compact-chips") {
      // Group runs of link_buttons into chip clusters; other blocks render normally.
      const nodes: React.ReactNode[] = [];
      let chipBucket: BioBlock[] = [];
      const flushChips = () => {
        if (chipBucket.length === 0) return;
        const items = chipBucket;
        chipBucket = [];
        nodes.push(
          <div key={`chips-${items[0].id}`} className="flex flex-wrap justify-center gap-2">
            {items.map((b) => {
              if (!b.link_short_code) return null;
              const label = linkButtonLabel(b);
              const href = shortHref(b.link_short_code);
              return (
                <a
                  key={b.id}
                  href={href}
                  onClick={linkClick}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-block-id={b.id}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium ${GLASS} ${highlightedBlockId === b.id ? "ring-2 ring-primary ring-offset-2 ring-offset-transparent" : ""}`}
                  style={textShadow}
                >
                  <span>{label}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                </a>
              );
            })}
          </div>,
        );
      };
      const items = groupStream(blocks);
      for (const it of items) {
        if (it.kind === "socials") {
          flushChips();
          nodes.push(wrapBlock(it.items[0].id, <SocialRow items={it.items} />));
          continue;
        }
        const b = it.block;
        if (b.type === "link_button") {
          chipBucket.push(b);
        } else {
          flushChips();
          nodes.push(wrapBlock(b.id, <BlockView block={b} variant="button" />));
        }
      }
      flushChips();
      return (
        <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:py-16 space-y-8">
          <ProfileHeader />
          <div className="space-y-4">{nodes}</div>
        </div>
      );
    }

    if (template === "story") {
      return (
        <div className="relative min-h-screen w-full">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-b from-transparent via-black/40 to-black/70" />
          <div className="relative mx-auto flex min-h-screen w-full max-w-[520px] flex-col justify-end px-5 pb-14 pt-24 space-y-8 text-white">
            <div style={{ textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>
              <div className="flex flex-col items-center text-center">
                <Avatar className={`h-24 w-24 ${AVATAR_RING}`}>
                  <AvatarImage
                    src={profile.avatar_url ?? undefined}
                    alt={profile.display_name ?? profile.username}
                    className="object-cover"
                  />
                  <AvatarFallback className="text-2xl">{initial}</AvatarFallback>
                </Avatar>
                <h1 className="mt-4 flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
                  <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
                  {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white shrink-0" />}
                </h1>
                <p className="mt-1 text-sm opacity-85">@{profile.username}</p>
                {profile.bio_text && (
                  <p className="mt-3 text-sm whitespace-pre-line opacity-95 leading-relaxed">
                    {profile.bio_text}
                  </p>
                )}
              </div>
            </div>
            <BlockStream variant="button" />
          </div>
        </div>
      );
    }

    // centered (default)
    return (
      <div className="mx-auto w-full max-w-[480px] px-5 py-12 sm:py-16 space-y-10">
        <ProfileHeader />
        <BlockStream variant="button" />
      </div>
    );
  }

  const content = (
    <div style={style} className="relative w-full min-h-full">
      {showShare && (
        <div className="absolute right-3 top-3 z-10">
          <Button
            size="icon"
            variant="secondary"
            className="h-9 w-9 rounded-full backdrop-blur-md bg-white/20 border border-white/30 text-current hover:bg-white/30"
            onClick={previewMode ? undefined : onShare}
            aria-label="Share this page"
            type="button"
          >
            <Share2 className="h-4 w-4" />
          </Button>
        </div>
      )}

      {renderTemplate()}

      {!previewMode && profile.show_cookie_consent && !cookieDismissed && (
        <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-lg bg-black/85 px-4 py-3 text-sm text-white shadow-lg backdrop-blur">
          <span className="flex-1">This site uses cookies.</span>
          <Button size="sm" variant="secondary" onClick={dismissCookies}>Accept</Button>
        </div>
      )}

      {showAdultGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4 text-center text-white">
          <div className="max-w-sm space-y-4">
            <h2 className="text-xl font-semibold">Adult content warning</h2>
            <p className="text-sm opacity-80">
              This page may contain content intended for adult audiences only.
            </p>
            <Button className="w-full" onClick={() => setAdultAccepted(true)}>
              I am 18 or older, continue
            </Button>
          </div>
        </div>
      )}
    </div>
  );

  if (scale) {
    return (
      <div className="relative overflow-hidden" style={{ width: "100%", height: "100%" }}>
        <div
          style={{
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            width: `${100 / scale}%`,
            height: `${100 / scale}%`,
          }}
        >
          {content}
        </div>
      </div>
    );
  }
  return content;
}
