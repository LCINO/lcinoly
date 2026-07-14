import { useCallback, useId, useMemo, useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { AlertTriangle, Download, Image as ImageIcon, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export type LinkQRCodeProps = {
  /** URL/text encoded into the QR. */
  value: string;
  /** Filename prefix for downloads (no extension). */
  filenameBase: string;
  /** Visible preview size (px). */
  previewSize?: number;
  /** Show the customization controls & download buttons. */
  showControls?: boolean;
  /** Preset default colors. */
  defaultFg?: string;
  defaultBg?: string;
};

const DEFAULT_FG = "#0F172A"; // matches Midnight Indigo foreground
const DEFAULT_BG = "#FFFFFF";

// WCAG relative luminance for contrast check.
function relLuminance(hex: string): number {
  const h = hex.replace("#", "");
  if (h.length !== 6) return 0;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrastRatio(a: string, b: string): number {
  const la = relLuminance(a);
  const lb = relLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function LinkQRCode({
  value,
  filenameBase,
  previewSize = 200,
  showControls = true,
  defaultFg = DEFAULT_FG,
  defaultBg = DEFAULT_BG,
}: LinkQRCodeProps) {
  const [fg, setFg] = useState(defaultFg);
  const [bg, setBg] = useState(defaultBg);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fgId = useId();
  const bgId = useId();
  const logoId = useId();

  const contrast = useMemo(() => contrastRatio(fg, bg), [fg, bg]);
  const lowContrast = contrast < 3;

  const imageSettings = useMemo(
    () =>
      logoDataUrl
        ? {
            src: logoDataUrl,
            height: Math.round(previewSize * 0.22),
            width: Math.round(previewSize * 0.22),
            excavate: true,
          }
        : undefined,
    [logoDataUrl, previewSize],
  );

  const handleLogoFile = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo must be under 2MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const downloadPng = useCallback(() => {
    // Render an offscreen high-res canvas that we control here.
    const size = 1024;
    const container = document.createElement("div");
    container.style.position = "fixed";
    container.style.left = "-10000px";
    container.style.top = "0";
    document.body.appendChild(container);
    // Use a real canvas via a temporary React-less approach: leverage the
    // already-mounted hidden hi-res canvas below via ref. Simpler: create
    // a canvas manually with qrcode.react by rendering into container is
    // not straightforward, so we use the mounted hi-res canvas via id.
    document.body.removeChild(container);

    const canvas = document.getElementById(`${filenameBase}-qr-hires`) as HTMLCanvasElement | null;
    if (!canvas) {
      toast.error("QR isn't ready yet");
      return;
    }
    // Draw logo overlay onto a clone so the source canvas keeps its excavated slot clean.
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(canvas, 0, 0, size, size);
    const trigger = (href: string, revoke?: () => void) => {
      const a = document.createElement("a");
      a.href = href;
      a.download = `${filenameBase}.png`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revoke) setTimeout(revoke, 0);
    };
    out.toBlob((blob) => {
      if (!blob) {
        trigger(out.toDataURL("image/png"));
        return;
      }
      const url = URL.createObjectURL(blob);
      trigger(url, () => URL.revokeObjectURL(url));
    }, "image/png");
  }, [filenameBase]);

  const downloadSvg = useCallback(() => {
    const svg = document.getElementById(`${filenameBase}-qr-svg`) as unknown as SVGSVGElement | null;
    if (!svg) {
      toast.error("QR isn't ready yet");
      return;
    }
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(clone);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${source}`], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filenameBase}.svg`;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }, [filenameBase]);

  const resetCustomization = () => {
    setFg(defaultFg);
    setBg(defaultBg);
    setLogoDataUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div
        className="rounded-xl border border-border/60 p-4 shrink-0"
        style={{ backgroundColor: bg }}
      >
        <QRCodeCanvas
          value={value || " "}
          size={previewSize}
          level="H"
          fgColor={fg}
          bgColor={bg}
          includeMargin={false}
          imageSettings={imageSettings}
        />
        {/* Hidden hi-res for PNG export. */}
        <div aria-hidden className="sr-only pointer-events-none absolute">
          <QRCodeCanvas
            id={`${filenameBase}-qr-hires`}
            value={value || " "}
            size={1024}
            level="H"
            fgColor={fg}
            bgColor={bg}
            includeMargin
            imageSettings={
              logoDataUrl
                ? { src: logoDataUrl, height: 220, width: 220, excavate: true }
                : undefined
            }
          />
          <QRCodeSVG
            id={`${filenameBase}-qr-svg`}
            value={value || " "}
            size={1024}
            level="H"
            fgColor={fg}
            bgColor={bg}
            includeMargin
            imageSettings={
              logoDataUrl
                ? { src: logoDataUrl, height: 220, width: 220, excavate: true }
                : undefined
            }
          />
        </div>
      </div>

      {showControls ? (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={fgId} className="text-xs">Foreground</Label>
              <div className="flex items-center gap-2">
                <Input
                  id={fgId}
                  type="color"
                  value={fg}
                  onChange={(e) => setFg(e.target.value)}
                  className="h-9 w-12 cursor-pointer p-1"
                />
                <Input
                  value={fg}
                  onChange={(e) => setFg(e.target.value)}
                  className="h-9 flex-1 font-mono text-xs"
                  maxLength={7}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={bgId} className="text-xs">Background</Label>
              <div className="flex items-center gap-2">
                <Input
                  id={bgId}
                  type="color"
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                  className="h-9 w-12 cursor-pointer p-1"
                />
                <Input
                  value={bg}
                  onChange={(e) => setBg(e.target.value)}
                  className="h-9 flex-1 font-mono text-xs"
                  maxLength={7}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={logoId} className="text-xs">Center logo (optional)</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id={logoId}
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleLogoFile(e.target.files?.[0] ?? null)}
                className="h-9 flex-1 min-w-[180px] text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-2 file:py-1 file:text-xs file:text-primary"
              />
              {logoDataUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLogoDataUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  <ImageIcon className="mr-1 h-3.5 w-3.5" /> Remove
                </Button>
              ) : null}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Kept under ~22% of the QR at error-correction level H so scans stay reliable.
            </p>
          </div>

          {lowContrast ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-700 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Contrast is low (ratio {contrast.toFixed(2)}). Scanners may struggle — pick
                colors with more contrast for reliable results.
              </span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="default" size="sm" onClick={downloadPng}>
              <Download className="mr-2 h-4 w-4" /> PNG
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={downloadSvg}>
              <Download className="mr-2 h-4 w-4" /> SVG
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={resetCustomization}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" /> Reset
            </Button>
            {!logoDataUrl ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="ml-auto"
              >
                <Upload className="mr-2 h-3.5 w-3.5" /> Upload logo
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
