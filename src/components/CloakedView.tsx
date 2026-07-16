import { ExternalLink, X } from "lucide-react";
import type { CtaPosition } from "@/components/CloakingSection";

export type CloakBanner = {
  logo_url: string | null;
  text: string | null;
  redirect_url: string | null;
  bg_color: string | null;
  text_color: string | null;
  position: CtaPosition | null;
};

export function CloakedView({
  targetUrl,
  banner,
}: {
  targetUrl: string;
  banner: CloakBanner | null;
}) {
  const pos = (banner?.position ?? "bottom_right") as CtaPosition;
  const showBanner =
    !!banner && (!!banner.text || !!banner.logo_url) && !!banner.redirect_url;

  const bannerBase =
    "pointer-events-auto fixed z-[60] max-w-[92vw] shadow-lg backdrop-blur-sm";
  const bannerPos =
    pos === "top_header"
      ? "left-0 right-0 top-0 flex items-center justify-center gap-3 px-4 py-2.5"
      : pos === "bottom_left"
        ? "bottom-4 left-4 flex items-center gap-3 rounded-xl px-4 py-2.5"
        : "bottom-4 right-4 flex items-center gap-3 rounded-xl px-4 py-2.5";

  const bg = banner?.bg_color || "#0f172a";
  const fg = banner?.text_color || "#ffffff";

  return (
    <div className="fixed inset-0 z-0 bg-background">
      <iframe
        src={targetUrl}
        title="Destination"
        className="h-full w-full border-0"
        // Loosen sandbox but keep it defined so the parent page can't be
        // navigated from inside the embedded destination.
        referrerPolicy="no-referrer-when-downgrade"
      />

      {/* Always-visible "Open in new tab" escape hatch. Positioned in the
          top-right by default, and moved to bottom-right when the CTA banner
          is using the top_header slot (so they don't overlap). */}
      <a
        href={targetUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`pointer-events-auto fixed z-[70] inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur transition hover:bg-background ${
          showBanner && pos === "top_header" ? "bottom-4 right-4" : "right-4 top-4"
        }`}
      >
        Open in new tab
        <ExternalLink className="h-3 w-3" aria-hidden="true" />
      </a>

      {showBanner && (
        <a
          href={banner!.redirect_url!}
          target="_blank"
          rel="noopener noreferrer"
          className={`${bannerBase} ${bannerPos} group text-sm font-medium transition hover:opacity-95`}
          style={{ background: bg, color: fg }}
        >
          {banner!.logo_url && (
            <img
              src={banner!.logo_url}
              alt=""
              className="h-6 w-6 shrink-0 rounded object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          )}
          {banner!.text && <span className="truncate">{banner!.text}</span>}
          <ExternalLink
            className="h-3.5 w-3.5 shrink-0 opacity-70 group-hover:opacity-100"
            aria-hidden="true"
          />
        </a>
      )}

      <span className="sr-only">
        <X aria-hidden="true" />
      </span>
    </div>
  );
}
