import { useState } from "react";
import { Check, Copy, Mail, Share2 } from "lucide-react";
import {
  FaFacebookF,
  FaWhatsapp,
  FaTelegram,
  FaLinkedinIn,
  FaPinterestP,
  FaFacebookMessenger,
  FaXTwitter,
} from "react-icons/fa6";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LinkQRCode } from "@/components/LinkQRCode";

type ShareLinkDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shortUrl: string;
  /** Optional title for share text (e.g. link title). */
  title?: string | null;
  /** Filename base for QR downloads (no extension). Usually short_code. */
  filenameBase: string;
};

type SharePlatform = {
  key: string;
  label: string;
  brand: string; // brand hex
  icon: React.ComponentType<{ className?: string }>;
  build: (url: string, text: string) => string;
};

import { BRAND_COLORS } from "@/lib/brand-colors";

const PLATFORMS: SharePlatform[] = [
  {
    key: "facebook",
    label: "Facebook",
    brand: BRAND_COLORS.facebook,
    icon: FaFacebookF,
    build: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
  },
  {
    key: "twitter",
    label: "X",
    brand: BRAND_COLORS.x,
    icon: FaXTwitter,
    build: (u, t) =>
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    brand: BRAND_COLORS.whatsapp,
    icon: FaWhatsapp,
    build: (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`.trim())}`,
  },
  {
    key: "telegram",
    label: "Telegram",
    brand: BRAND_COLORS.telegram,
    icon: FaTelegram,
    build: (u, t) =>
      `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    brand: BRAND_COLORS.linkedin,
    icon: FaLinkedinIn,
    build: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
  },
  {
    key: "pinterest",
    label: "Pinterest",
    brand: BRAND_COLORS.pinterest,
    icon: FaPinterestP,
    build: (u, t) =>
      `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(u)}&description=${encodeURIComponent(t)}`,
  },
  {
    key: "messenger",
    label: "Messenger",
    brand: BRAND_COLORS.messenger,
    icon: FaFacebookMessenger,
    build: (u) =>
      `https://www.facebook.com/dialog/send?link=${encodeURIComponent(u)}&app_id=291494419107518&redirect_uri=${encodeURIComponent(u)}`,
  },
  {
    key: "email",
    label: "Email",
    brand: BRAND_COLORS.email,
    icon: Mail,
    build: (u, t) =>
      `mailto:?subject=${encodeURIComponent(t || "Check this out")}&body=${encodeURIComponent(`${t ? `${t}\n\n` : ""}${u}`)}`,
  },
];

export function ShareLinkDialog({
  open,
  onOpenChange,
  shortUrl,
  title,
  filenameBase,
}: ShareLinkDialogProps) {
  const [copied, setCopied] = useState(false);
  const shareText = (title?.trim() || "").slice(0, 200);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const openShare = (p: SharePlatform) => {
    const href = p.build(shortUrl, shareText);
    if (p.key === "email") {
      window.location.href = href;
      return;
    }
    window.open(href, "_blank", "noopener,noreferrer,width=680,height=640");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg overflow-hidden p-0">
        <DialogHeader className="border-b border-border/60 bg-gradient-to-br from-primary/10 via-transparent to-transparent px-6 py-5">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-glow text-white shadow-inner">
              <Share2 className="h-4 w-4" />
            </span>
            Share this link
          </DialogTitle>
          <DialogDescription>
            Copy, share to a social platform, or download a customizable QR code.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-6">
          {/* 1) COPY LINK */}
          <section className="rounded-xl border-l-4 border-l-primary/60 bg-muted/30 p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-primary/80">
              Copy link
            </p>
            <div className="flex items-center gap-2">
              <Input readOnly value={shortUrl} className="h-9 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button size="sm" onClick={handleCopy} className="shrink-0">
                {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </section>

          {/* 2) SHARE TO */}
          <section className="rounded-xl border-l-4 border-l-emerald-500/60 bg-muted/30 p-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Share to
            </p>
            <div className="grid grid-cols-4 gap-2">
              {PLATFORMS.map((p) => {
                const Icon = p.icon;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => openShare(p)}
                    className="group flex flex-col items-center gap-1.5 rounded-lg border border-border/60 bg-background/60 px-2 py-3 text-[11px] font-medium text-foreground/80 transition-all hover:-translate-y-0.5 hover:border-border hover:shadow-md"
                    aria-label={`Share on ${p.label}`}
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white transition-transform group-hover:scale-105"
                      style={{ backgroundColor: p.brand }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    {p.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3) QR CODE */}
          <section className="rounded-xl border-l-4 border-l-fuchsia-500/60 bg-muted/30 p-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">
              QR code
            </p>
            <LinkQRCode
              value={shortUrl}
              filenameBase={`${filenameBase}-share`}
              previewSize={176}
            />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
