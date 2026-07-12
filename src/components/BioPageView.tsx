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
  /** When true, disables click-through, view logging, and interstitials for editor preview. */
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
    fontFamily: p.font_family
      ? `"${p.font_family}", system-ui, sans-serif`
      : undefined,
    minHeight: "100%",
  };
}

export function BioPageView({ profile, links, previewMode = false, scale }: Props) {
  const [adultAccepted, setAdultAccepted] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const template = profile.display_template || "centered";
  const showVerified = !!profile.show_verified_icon;
  const showShare = profile.show_share_button !== false;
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

  async function onShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = profile.display_name || `@${profile.username}`;
    try {
      if (typeof navigator !== "undefined" && "share" in navigator) {
        await (navigator as Navigator).share({ title, url });
        return;
      }
    } catch {
      /* fallback below */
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

  const wrapperOuter: React.CSSProperties = scale
    ? {
        transform: `scale(${scale})`,
        transformOrigin: "top left",
        width: `${100 / scale}%`,
        height: `${100 / scale}%`,
      }
    : {};

  const content = (
    <div style={style} className="relative w-full min-h-full">
      {showShare && (
        <div className="absolute right-3 top-3 z-10">
          <Button
            size="icon"
            variant="secondary"
            className="h-9 w-9 rounded-full bg-black/10 hover:bg-black/20 text-current border-0"
            onClick={previewMode ? undefined : onShare}
            aria-label="Share this page"
            type="button"
          >
            <Share2 className="h-4 w-4" />
          </Button>
        </div>
      )}

      {template === "list" ? (
        <div className="mx-auto w-full max-w-[520px] px-5 py-10 sm:py-14">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 border border-black/10">
              <AvatarImage src={profile.avatar_url ?? undefined} alt={profile.display_name ?? profile.username} />
              <AvatarFallback>{initial}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="flex items-center gap-1.5 text-lg font-semibold truncate">
                {profile.display_name || `@${profile.username}`}
                {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white" />}
              </h1>
              <p className="text-sm opacity-70">@{profile.username}</p>
            </div>
          </div>
          {profile.bio_text && (
            <p className="mt-3 text-sm whitespace-pre-line opacity-90">{profile.bio_text}</p>
          )}
          <ul className="mt-6 space-y-2">
            {links.map((l) => (
              <li key={l.short_code}>
                <a
                  href={previewMode ? undefined : `/${encodeURIComponent(l.short_code)}`}
                  onClick={previewMode ? (e) => e.preventDefault() : undefined}
                  className="flex items-center justify-between gap-3 rounded-lg border border-current/20 bg-black/5 px-4 py-3 text-sm font-medium hover:bg-black/10 transition"
                >
                  <span className="truncate">{l.title}</span>
                  <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[480px] px-4 py-10 sm:py-14">
          <div className="flex flex-col items-center text-center">
            <Avatar className="h-24 w-24 border border-black/10 shadow-sm">
              <AvatarImage src={profile.avatar_url ?? undefined} alt={profile.display_name ?? profile.username} />
              <AvatarFallback className="text-2xl">{initial}</AvatarFallback>
            </Avatar>
            <h1 className="mt-4 flex items-center gap-1.5 text-xl font-semibold tracking-tight">
              {profile.display_name || `@${profile.username}`}
              {showVerified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white" />}
            </h1>
            <p className="mt-1 text-sm opacity-70">@{profile.username}</p>
            {profile.bio_text && (
              <p className="mt-3 text-sm whitespace-pre-line opacity-90">{profile.bio_text}</p>
            )}
          </div>
          <ul className="mt-8 space-y-3">
            {links.map((l) => (
              <li key={l.short_code}>
                <a
                  href={previewMode ? undefined : `/${encodeURIComponent(l.short_code)}`}
                  onClick={previewMode ? (e) => e.preventDefault() : undefined}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-current/20 bg-black/5 px-5 py-4 text-center text-sm font-medium shadow-sm transition hover:bg-black/10"
                >
                  <span className="flex-1 truncate">{l.title}</span>
                  <ExternalLink className="h-4 w-4 shrink-0 opacity-70" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!previewMode && profile.show_cookie_consent && !cookieDismissed && (
        <div className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-lg bg-black/85 px-4 py-3 text-sm text-white shadow-lg backdrop-blur">
          <span className="flex-1">This site uses cookies.</span>
          <Button size="sm" variant="secondary" onClick={dismissCookies}>
            Accept
          </Button>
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
        <div style={wrapperOuter}>{content}</div>
      </div>
    );
  }
  return content;
}
