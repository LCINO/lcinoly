import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, Frame, Loader2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export type CtaPosition = "bottom_right" | "top_header" | "bottom_left";

export type CloakingConfig = {
  cloaking_enabled: boolean;
  cta_banner_enabled: boolean;
  cta_banner_logo_url: string | null;
  cta_banner_text: string | null;
  cta_banner_redirect_url: string | null;
  cta_banner_bg_color: string | null;
  cta_banner_text_color: string | null;
  cta_banner_position: CtaPosition | null;
};

export const defaultCloakingConfig: CloakingConfig = {
  cloaking_enabled: false,
  cta_banner_enabled: false,
  cta_banner_logo_url: null,
  cta_banner_text: null,
  cta_banner_redirect_url: null,
  cta_banner_bg_color: "#0f172a",
  cta_banner_text_color: "#ffffff",
  cta_banner_position: "bottom_right",
};

const MAX_LOGO_BYTES = 500 * 1024; // 500 KB

async function uploadBannerLogo(file: File): Promise<string> {
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error("Logo must be 500KB or less.");
  }
  if (!/^image\/(png|jpeg|jpg|webp|svg\+xml)$/i.test(file.type)) {
    throw new Error("Only PNG, JPG, WEBP, or SVG images are allowed.");
  }
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) throw new Error("Sign in required to upload.");
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  const path = `${userData.user.id}/cta-${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("og-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw new Error(upErr.message);
  const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
  const { data: signed, error: signErr } = await supabase.storage
    .from("og-images")
    .createSignedUrl(path, TEN_YEARS);
  if (signErr || !signed?.signedUrl) throw new Error(signErr?.message ?? "Could not sign URL");
  return signed.signedUrl;
}

const POSITIONS: Array<{ id: CtaPosition; label: string; hint: string }> = [
  { id: "bottom_right", label: "Bottom right", hint: "Floating card in the corner" },
  { id: "top_header", label: "Top header", hint: "Full-width bar across the top" },
  { id: "bottom_left", label: "Bottom left", hint: "Floating card, opposite side" },
];

function PositionTile({
  pos,
  active,
  onClick,
}: {
  pos: (typeof POSITIONS)[number];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative flex flex-col gap-1.5 rounded-lg border p-2 text-left transition ${
        active
          ? "border-primary bg-primary/5 ring-1 ring-primary/40"
          : "border-border/60 hover:border-border"
      }`}
    >
      <div className="relative h-14 w-full overflow-hidden rounded-md bg-muted/60">
        {pos.id === "top_header" && (
          <div className="absolute inset-x-1 top-1 h-2 rounded-sm bg-primary/70" />
        )}
        {pos.id === "bottom_right" && (
          <div className="absolute bottom-1 right-1 h-3 w-8 rounded-sm bg-primary/70" />
        )}
        {pos.id === "bottom_left" && (
          <div className="absolute bottom-1 left-1 h-3 w-8 rounded-sm bg-primary/70" />
        )}
      </div>
      <div>
        <div className="text-xs font-medium text-foreground">{pos.label}</div>
        <div className="text-[10px] text-muted-foreground">{pos.hint}</div>
      </div>
    </button>
  );
}

export function CloakingSection({
  open,
  setOpen,
  value,
  onChange,
  idPrefix = "cloak",
}: {
  open: boolean;
  setOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  value: CloakingConfig;
  onChange: (v: CloakingConfig) => void;
  idPrefix?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const patch = (p: Partial<CloakingConfig>) => onChange({ ...value, ...p });

  const onPickFile = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadBannerLogo(file);
      patch({ cta_banner_logo_url: url });
      toast.success("Logo uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const activePos = (value.cta_banner_position ?? "bottom_right") as CtaPosition;

  return (
    <div className="rounded-lg border border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <Frame className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Cloaking & CTA Banner (optional)</span>
          {value.cloaking_enabled && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {value.cta_banner_enabled ? "cloak + banner" : "cloak"}
            </span>
          )}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
      </button>
      {open && (
        <div className="space-y-5 border-t border-border/60 px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <Label htmlFor={`${idPrefix}-enable`} className="cursor-pointer">
                Enable cloaking
              </Label>
              <p className="text-xs text-muted-foreground">
                Keep visitors on your short-link domain by loading the destination inside an iframe
                instead of redirecting. Some sites block iframe embedding (X-Frame-Options / CSP);
                that can't be detected in advance, so we always show a visible{" "}
                <span className="font-medium text-foreground">"Open in new tab"</span> escape hatch as
                a fallback.
              </p>
            </div>
            <Switch
              id={`${idPrefix}-enable`}
              checked={value.cloaking_enabled}
              onCheckedChange={(v) =>
                patch({
                  cloaking_enabled: v,
                  ...(v ? {} : { cta_banner_enabled: false }),
                })
              }
            />
          </div>

          {value.cloaking_enabled && (
            <div className="space-y-4 rounded-md border border-border/40 bg-muted/20 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <Label htmlFor={`${idPrefix}-banner`} className="cursor-pointer">
                    Show CTA banner
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Overlay a small call-to-action on top of the cloaked page.
                  </p>
                </div>
                <Switch
                  id={`${idPrefix}-banner`}
                  checked={value.cta_banner_enabled}
                  onCheckedChange={(v) => patch({ cta_banner_enabled: v })}
                />
              </div>

              {value.cta_banner_enabled && (
                <div className="space-y-4">
                  {/* Logo */}
                  <div className="space-y-2">
                    <Label>Banner logo (optional)</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        value={value.cta_banner_logo_url ?? ""}
                        onChange={(e) => patch({ cta_banner_logo_url: e.target.value || null })}
                        placeholder="https://example.com/logo.png"
                        className="h-10 rounded-lg"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 shrink-0 gap-2"
                        onClick={() => inputRef.current?.click()}
                        disabled={uploading}
                      >
                        {uploading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        Upload
                      </Button>
                      {value.cta_banner_logo_url && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          onClick={() => patch({ cta_banner_logo_url: null })}
                          aria-label="Clear logo"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      <input
                        ref={inputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void onPickFile(f);
                          e.currentTarget.value = "";
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">PNG / JPG / WEBP / SVG, up to 500KB.</p>
                  </div>

                  {/* Text */}
                  <div className="space-y-2">
                    <Label htmlFor={`${idPrefix}-text`}>Banner text</Label>
                    <Input
                      id={`${idPrefix}-text`}
                      value={value.cta_banner_text ?? ""}
                      onChange={(e) => patch({ cta_banner_text: e.target.value || null })}
                      placeholder="Special offer — 20% off today"
                      maxLength={140}
                      className="h-10 rounded-lg"
                    />
                  </div>

                  {/* Redirect URL */}
                  <div className="space-y-2">
                    <Label htmlFor={`${idPrefix}-redirect`}>Click destination</Label>
                    <Input
                      id={`${idPrefix}-redirect`}
                      type="url"
                      value={value.cta_banner_redirect_url ?? ""}
                      onChange={(e) =>
                        patch({ cta_banner_redirect_url: e.target.value || null })
                      }
                      placeholder="https://your-offer.example.com"
                      className="h-10 rounded-lg"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Where the banner takes the visitor when clicked. Opens in a new tab.
                    </p>
                  </div>

                  {/* Colors */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor={`${idPrefix}-bg`}>Background</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`${idPrefix}-bg`}
                          type="color"
                          value={value.cta_banner_bg_color ?? "#0f172a"}
                          onChange={(e) => patch({ cta_banner_bg_color: e.target.value })}
                          className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border/60 bg-transparent"
                        />
                        <Input
                          value={value.cta_banner_bg_color ?? ""}
                          onChange={(e) => patch({ cta_banner_bg_color: e.target.value || null })}
                          placeholder="#0f172a"
                          className="h-10 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`${idPrefix}-fg`}>Text color</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`${idPrefix}-fg`}
                          type="color"
                          value={value.cta_banner_text_color ?? "#ffffff"}
                          onChange={(e) => patch({ cta_banner_text_color: e.target.value })}
                          className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-border/60 bg-transparent"
                        />
                        <Input
                          value={value.cta_banner_text_color ?? ""}
                          onChange={(e) =>
                            patch({ cta_banner_text_color: e.target.value || null })
                          }
                          placeholder="#ffffff"
                          className="h-10 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Position */}
                  <div className="space-y-2">
                    <Label>Position</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {POSITIONS.map((p) => (
                        <PositionTile
                          key={p.id}
                          pos={p}
                          active={activePos === p.id}
                          onClick={() => patch({ cta_banner_position: p.id })}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
