import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight, ExternalLink, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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
  embedSrcFor,
  embedAspectClass,
  linkButtonLabel,
  socialPlatformMeta,
  socialHref,
  mapEmbedSrc,
} from "@/lib/bio-blocks";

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
};

type Props = {
  profile: BioViewData;
  blocks: BioBlock[];
  /** When true, disables click-through, view logging, and interstitials. */
  previewMode?: boolean;
  scale?: number;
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

export function BioPageView({ profile, blocks, previewMode = false, scale }: Props) {
  const [adultAccepted, setAdultAccepted] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const template = profile.display_template || "centered";
  const showVerified = !!profile.show_verified_icon;
  const showShare = profile.show_share_button !== false;
  const hasBgImage = !!profile.background_image_url;
  const initial = (profile.display_name || profile.username || "?").slice(0, 1).toUpperCase();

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

  const style = useMemo(() => bgStyle(profile), [profile]);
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
                className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition hover:bg-black/70"
                aria-label={`Open ${label}`}
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          );
        }
      }

      if (variant === "grid") {
        return (
          <a
            href={href}
            onClick={linkClick}
            className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-sm font-medium ${GLASS}`}
            style={textShadow}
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
            className="group inline-flex items-center gap-1.5 text-sm underline underline-offset-4 decoration-current/40 hover:decoration-current transition"
            style={textShadow}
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
          className={`flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-sm font-medium ${GLASS}`}
          style={textShadow}
        >
          <span className="flex-1 truncate">{label}</span>
          <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
        </a>
      );
    }
    return null;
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
            {cluster.map((b) => (
              <BlockView key={b.id} block={b} variant="grid" />
            ))}
          </div>,
        );
        cluster = [];
      };
      for (const b of gridFor) {
        if (b.type === "link_button") {
          cluster.push(b);
        } else {
          flush();
          out.push(
            <div key={b.id}>
              <BlockView block={b} variant="grid" />
            </div>,
          );
        }
      }
      flush();
      return <div className="space-y-4">{out}</div>;
    }

    if (variant === "stack") {
      // Stack template: link buttons overlap slightly; text blocks reset the stack.
      const nodes: React.ReactNode[] = [];
      let linkIndex = 0;
      for (const b of blocks) {
        if (b.type === "link_button") {
          const overlap = linkIndex > 0 ? -12 : 0;
          nodes.push(
            <div
              key={b.id}
              style={{ marginTop: overlap, zIndex: 1000 - linkIndex, position: "relative" }}
            >
              <BlockView block={b} variant="stack" />
            </div>,
          );
          linkIndex++;
        } else {
          linkIndex = 0;
          nodes.push(
            <div key={b.id} className="mt-4">
              <BlockView block={b} variant="stack" />
            </div>,
          );
        }
      }
      return <div>{nodes}</div>;
    }

    if (variant === "minimal-text") {
      return (
        <div className="space-y-4">
          {blocks.map((b) => {
            if (b.type === "link_button") {
              return (
                <div key={b.id}>
                  <BlockView block={b} variant="minimal-text" />
                </div>
              );
            }
            return <BlockView key={b.id} block={b} variant="minimal-text" />;
          })}
        </div>
      );
    }

    // default: "button"
    return (
      <div className="space-y-3">
        {blocks.map((b) => (
          <BlockView key={b.id} block={b} variant="button" />
        ))}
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
