import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, ExternalLink, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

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
};

export type BioViewLink = {
  short_code: string;
  title: string;
  original_url: string;
};

type Props = {
  profile: BioViewData;
  links: BioViewLink[];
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

export function BioPageView({ profile, links, previewMode = false, scale }: Props) {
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

  // Subtle text shadow for readability over background images.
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

  const linkHref = (l: BioViewLink) =>
    previewMode ? undefined : `/${encodeURIComponent(l.short_code)}`;
  const linkClick = previewMode ? (e: React.MouseEvent) => e.preventDefault() : undefined;

  // Shared glass classes.
  const glass =
    "backdrop-blur-md bg-white/15 border border-white/25 shadow-[0_4px_20px_-6px_rgba(0,0,0,0.25)] transition duration-200 hover:bg-white/25 hover:scale-[1.02] hover:shadow-[0_8px_24px_-6px_rgba(0,0,0,0.35)] active:scale-[0.98]";

  const avatarRing =
    "ring-2 ring-white/50 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.4)]";

  function ProfileHeader({ compact = false }: { compact?: boolean }) {
    return (
      <div className={compact ? "flex items-center gap-4" : "flex flex-col items-center text-center"}>
        <Avatar className={`${compact ? "h-16 w-16" : "h-24 w-24"} ${avatarRing}`}>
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

  function renderTemplate() {
    if (template === "list") {
      return (
        <div className="mx-auto w-full max-w-[520px] px-5 py-12 sm:py-16">
          <ProfileHeader compact />
          {profile.bio_text && (
            <p className="mt-5 text-sm whitespace-pre-line opacity-90 leading-relaxed" style={textShadow}>
              {profile.bio_text}
            </p>
          )}
          <ul className="mt-8 space-y-3">
            {links.map((l) => (
              <li key={l.short_code}>
                <a
                  href={linkHref(l)}
                  onClick={linkClick}
                  className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium ${glass}`}
                  style={textShadow}
                >
                  <span className="truncate">{l.title}</span>
                  <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (template === "grid") {
      return (
        <div className="mx-auto w-full max-w-[560px] px-5 py-12 sm:py-16">
          <ProfileHeader />
          <ul className="mt-10 grid grid-cols-2 gap-3">
            {links.map((l) => (
              <li key={l.short_code}>
                <a
                  href={linkHref(l)}
                  onClick={linkClick}
                  className={`flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-sm font-medium ${glass}`}
                  style={textShadow}
                >
                  <ExternalLink className="h-5 w-5 opacity-80" />
                  <span className="line-clamp-2 leading-tight">{l.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (template === "card-stack") {
      return (
        <div className="mx-auto w-full max-w-[480px] px-5 py-12 sm:py-16">
          <div className={`rounded-3xl p-6 ${glass} !bg-white/25 hover:!scale-100`}>
            <ProfileHeader />
          </div>
          <ul className="mt-10 space-y-[-8px]">
            {links.map((l, i) => (
              <li key={l.short_code} style={{ zIndex: links.length - i, position: "relative" }}>
                <a
                  href={linkHref(l)}
                  onClick={linkClick}
                  className={`flex items-center justify-between gap-3 rounded-2xl px-5 py-4 text-sm font-medium ${glass}`}
                  style={{
                    ...textShadow,
                    marginTop: i === 0 ? 0 : -12,
                  }}
                >
                  <span className="truncate">{l.title}</span>
                  <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (template === "minimal") {
      return (
        <div className="mx-auto w-full max-w-[440px] px-5 py-14 sm:py-20">
          <div>
            <h1
              className="flex items-center gap-1.5 text-base font-medium tracking-tight"
              style={textShadow}
            >
              <span className="truncate">{profile.display_name || `@${profile.username}`}</span>
              {showVerified && <BadgeCheck className="h-4 w-4 fill-sky-500 text-white shrink-0" />}
            </h1>
            {profile.bio_text && (
              <p className="mt-3 text-sm whitespace-pre-line opacity-80 leading-relaxed" style={textShadow}>
                {profile.bio_text}
              </p>
            )}
          </div>
          <ul className="mt-10 space-y-4">
            {links.map((l) => (
              <li key={l.short_code}>
                <a
                  href={linkHref(l)}
                  onClick={linkClick}
                  className="group inline-flex items-center gap-1.5 text-sm underline underline-offset-4 decoration-current/40 hover:decoration-current transition"
                  style={textShadow}
                >
                  <span>{l.title}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100 transition" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    // centered (default)
    return (
      <div className="mx-auto w-full max-w-[480px] px-5 py-12 sm:py-16">
        <ProfileHeader />
        <ul className="mt-10 space-y-3">
          {links.map((l) => (
            <li key={l.short_code}>
              <a
                href={linkHref(l)}
                onClick={linkClick}
                className={`group flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-center text-sm font-medium ${glass}`}
                style={textShadow}
              >
                <span className="flex-1 truncate">{l.title}</span>
                <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
              </a>
            </li>
          ))}
        </ul>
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
