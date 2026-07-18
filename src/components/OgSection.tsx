import { useRef, useState } from "react";
import { ChevronDown, ChevronRight, Hash, Image as ImageIcon, Loader2, Plus, Share2, Sparkles, TrendingUp, Upload, X } from "lucide-react";
import {
  SiFacebook,
  SiX,
  SiPinterest,
  SiWhatsapp,
  SiTelegram,
} from "react-icons/si";
import { FaLinkedin as SiLinkedin } from "react-icons/fa";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  OG_PLATFORMS,
  OG_PLATFORM_LABEL,
  type OgOverrides,
  type OgPlatform,
} from "@/lib/og";

const BRAND_ICON: Record<OgPlatform, { Icon: typeof SiFacebook; color: string }> = {
  facebook: { Icon: SiFacebook, color: "#1877F2" },
  twitter: { Icon: SiX, color: "#FFFFFF" },
  linkedin: { Icon: SiLinkedin, color: "#0A66C2" },
  pinterest: { Icon: SiPinterest, color: "#E60023" },
  whatsapp: { Icon: SiWhatsapp, color: "#25D366" },
  telegram: { Icon: SiTelegram, color: "#26A5E4" },
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365 * 10; // 10y

async function uploadOgImage(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image must be 2MB or less.");
  }
  if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
    throw new Error("Only PNG, JPG, or WEBP images are allowed.");
  }
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) throw new Error("Sign in required to upload.");
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  const path = `${userData.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("og-images")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw new Error(upErr.message);
  const { data: signed, error: signErr } = await supabase.storage
    .from("og-images")
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (signErr || !signed?.signedUrl) throw new Error(signErr?.message ?? "Could not sign URL");
  return signed.signedUrl;
}

function OgImageField({
  value,
  onChange,
  id,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  id: string;
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const onPickFile = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadOgImage(file);
      onChange(url);
      toast.success("Image uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          id={id}
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? "https://example.com/preview.png"}
          className="h-10 rounded-lg"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-10 shrink-0 gap-2"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          Upload
        </Button>
        {value && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-10 shrink-0"
            onClick={() => onChange("")}
            aria-label="Clear image"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onPickFile(f);
          e.target.value = "";
        }}
      />
      {value && (
        <div className="overflow-hidden rounded-md border border-border/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt=""
            className="h-32 w-full object-cover bg-muted"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
        </div>
      )}
    </div>
  );
}

function PreviewCard({
  title,
  description,
  imageUrl,
  destinationHost,
}: {
  title: string;
  description: string;
  imageUrl: string;
  destinationHost: string;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border/60 bg-card">
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="h-40 w-full object-cover"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      ) : (
        <div className="flex h-40 w-full items-center justify-center bg-muted/40 text-muted-foreground">
          <ImageIcon className="h-8 w-8" />
        </div>
      )}
      <div className="space-y-1 px-3 py-2">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {destinationHost || "your-site.com"}
        </div>
        <div className="line-clamp-2 text-sm font-semibold">
          {title || "Preview title"}
        </div>
        <div className="line-clamp-2 text-xs text-muted-foreground">
          {description || "A short description shown on social platforms when this link is shared."}
        </div>
      </div>
    </div>
  );
}

export function OgSection({
  open,
  setOpen,
  destinationUrl,
  ogTitle,
  setOgTitle,
  ogDescription,
  setOgDescription,
  ogImageUrl,
  setOgImageUrl,
  overrides,
  setOverrides,
  idPrefix = "og",
}: {
  open: boolean;
  setOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  destinationUrl: string;
  ogTitle: string;
  setOgTitle: (v: string) => void;
  ogDescription: string;
  setOgDescription: (v: string) => void;
  ogImageUrl: string;
  setOgImageUrl: (v: string) => void;
  overrides: OgOverrides;
  setOverrides: (updater: (prev: OgOverrides) => OgOverrides) => void;
  idPrefix?: string;
}) {
  const [tab, setTab] = useState<"default" | OgPlatform>("default");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<{ text: string; contentAvailable: boolean; viral: string[]; niche: string[] } | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const canSuggest = (() => {
    try {
      const u = new URL(destinationUrl);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  })();

  const handleSuggestDescription = async () => {
    if (!canSuggest || suggesting) return;
    setSuggesting(true);
    setSuggestion(null);
    setSuggestError(null);
    try {
      const { data, error } = await supabase.functions.invoke("suggest-og-description", {
        body: { original_url: destinationUrl },
      });
      if (error || (data && typeof data === "object" && "error" in data)) {
        setSuggestError("Couldn't generate — try again or enter manually.");
      } else if (data && typeof (data as { suggestion?: unknown }).suggestion === "string") {
        const d = data as { suggestion: string; contentAvailable?: boolean; hashtag_groups?: { viral?: unknown; niche?: unknown }; hashtags?: unknown };
        const viral = Array.isArray(d.hashtag_groups?.viral) ? (d.hashtag_groups!.viral as unknown[]).filter((v): v is string => typeof v === "string") : [];
        const niche = Array.isArray(d.hashtag_groups?.niche) ? (d.hashtag_groups!.niche as unknown[]).filter((v): v is string => typeof v === "string") : [];
        setSuggestion({ text: d.suggestion, contentAvailable: Boolean(d.contentAvailable), viral, niche });
      } else {
        setSuggestError("Couldn't generate — try again or enter manually.");
      }
    } catch {
      setSuggestError("Couldn't generate — try again or enter manually.");
    } finally {
      setSuggesting(false);
    }
  };

  const destinationHost = (() => {
    try {
      return destinationUrl ? new URL(destinationUrl).hostname : "";
    } catch {
      return "";
    }
  })();

  const filledCount =
    (ogTitle.trim() ? 1 : 0) +
    (ogDescription.trim() ? 1 : 0) +
    (ogImageUrl.trim() ? 1 : 0);
  const overrideCount = OG_PLATFORMS.filter((p) => {
    const o = overrides[p];
    return o && ((o.title?.trim() ?? "") || (o.description?.trim() ?? "") || (o.image_url?.trim() ?? ""));
  }).length;

  const updatePlatform = (p: OgPlatform, key: "title" | "description" | "image_url", value: string) => {
    setOverrides((prev) => ({
      ...prev,
      [p]: { ...(prev[p] ?? {}), [key]: value },
    }));
  };

  return (
    <div className="rounded-lg border border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <Share2 className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Social Preview (optional)</span>
          {(filledCount > 0 || overrideCount > 0) && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {filledCount > 0 ? "default set" : null}
              {filledCount > 0 && overrideCount > 0 ? " · " : null}
              {overrideCount > 0 ? `${overrideCount} override${overrideCount === 1 ? "" : "s"}` : null}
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
        <div className="space-y-4 border-t border-border/60 px-4 py-4">
          <p className="text-xs text-muted-foreground">
            Customize the preview shown when this link is shared on social platforms. The
            Default tab applies to every platform; override tabs only apply to that platform.
          </p>

          {/* Tabs */}
          <div className="-mx-1 flex flex-wrap items-center gap-1 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTab("default")}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === "default"
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-accent/40"
              }`}
            >
              <Share2 className="h-3.5 w-3.5" />
              Default
            </button>
            {OG_PLATFORMS.map((p) => {
              const { Icon, color } = BRAND_ICON[p];
              const set = overrides[p];
              const isSet = !!(set?.title?.trim() || set?.description?.trim() || set?.image_url?.trim());
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setTab(p)}
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === p
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-accent/40"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color }} />
                  {OG_PLATFORM_LABEL[p]}
                  {isSet && (
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full bg-primary"
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Panel */}
          {tab === "default" ? (
            <div className="grid gap-4 md:grid-cols-[1fr_240px]">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`${idPrefix}-title`}>Title</Label>
                  <Input
                    id={`${idPrefix}-title`}
                    value={ogTitle}
                    onChange={(e) => setOgTitle(e.target.value)}
                    placeholder="Great content, worth sharing"
                    maxLength={120}
                    className="h-10 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={`${idPrefix}-desc`}>Description</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5 px-2 text-xs text-primary hover:bg-primary/10"
                      disabled={!canSuggest || suggesting}
                      onClick={handleSuggestDescription}
                      title={canSuggest ? "Suggest a description with AI" : "Enter a destination URL first"}
                    >
                      {suggesting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {suggesting ? "Suggesting…" : "Suggest with AI"}
                    </Button>
                  </div>
                  <Textarea
                    id={`${idPrefix}-desc`}
                    value={ogDescription}
                    onChange={(e) => setOgDescription(e.target.value)}
                    placeholder="A short description shown on social platforms."
                    maxLength={300}
                    rows={3}
                    className="rounded-lg"
                  />
                  {suggestError && (
                    <p className="text-[11px] text-destructive">{suggestError}</p>
                  )}
                  {suggestion && (
                    <div className="rounded-md border border-primary/20 bg-primary/5 p-2 space-y-1.5">
                      <p className="text-xs text-foreground">{suggestion.text}</p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                          onClick={() => {
                            setOgDescription(suggestion.text.slice(0, 300));
                            setSuggestion(null);
                          }}
                        >
                          Use this
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={() => setSuggestion(null)}
                        >
                          Dismiss
                        </Button>
                        {!suggestion.contentAvailable && (
                          <span className="ml-auto text-[11px] italic text-muted-foreground">
                            Based on URL only — destination content unavailable.
                          </span>
                        )}
                      </div>
                      {(suggestion.viral.length > 0 || suggestion.niche.length > 0) && (
                        <div className="space-y-2 border-t border-primary/15 pt-2">
                          {(() => {
                            const appendHashtags = (tags: string[]) => {
                              if (tags.length === 0) return;
                              const toAdd = tags.map((t) => `#${t}`).join(" ");
                              const current = ogDescription.trimEnd();
                              const combined = current.length > 0 ? `${current} ${toAdd}` : toAdd;
                              setOgDescription(combined.slice(0, 300));
                            };
                            const allTags = [...suggestion.viral, ...suggestion.niche];
                            const Chip = ({ tag }: { tag: string }) => (
                              <button
                                type="button"
                                onClick={() => appendHashtags([tag])}
                                className="group inline-flex items-center gap-1 rounded-full border border-primary/20 bg-background px-2 py-0.5 text-[11px] text-foreground hover:bg-primary/10"
                                title="Add to description"
                              >
                                <span className="text-muted-foreground">#</span>
                                {tag}
                                <Plus className="h-3 w-3 text-primary opacity-70 group-hover:opacity-100" />
                              </button>
                            );
                            return (
                              <>
                                {suggestion.viral.length > 0 && (
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-primary/80">
                                      <TrendingUp className="h-3 w-3" /> Trending
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {suggestion.viral.map((t) => <Chip key={t} tag={t} />)}
                                    </div>
                                  </div>
                                )}
                                {suggestion.niche.length > 0 && (
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                      <Hash className="h-3 w-3" /> Specific
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                      {suggestion.niche.map((t) => <Chip key={t} tag={t} />)}
                                    </div>
                                  </div>
                                )}
                                {allTags.length > 0 && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                                    onClick={() => appendHashtags(allTags)}
                                  >
                                    Add all
                                  </Button>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${idPrefix}-image`}>Preview image</Label>
                  <OgImageField
                    id={`${idPrefix}-image`}
                    value={ogImageUrl}
                    onChange={setOgImageUrl}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    PNG / JPG / WEBP · max 2MB · 1200×630 recommended
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-[10px] font-medium uppercase tracking-wider text-primary/80">
                  Live preview
                </div>
                <PreviewCard
                  title={ogTitle}
                  description={ogDescription}
                  imageUrl={ogImageUrl}
                  destinationHost={destinationHost}
                />
              </div>
            </div>
          ) : (
            <PlatformOverridePanel
              platform={tab}
              overrides={overrides}
              defaults={{ title: ogTitle, description: ogDescription, imageUrl: ogImageUrl }}
              onChange={updatePlatform}
              onClear={(p) =>
                setOverrides((prev) => {
                  const next = { ...prev };
                  delete next[p];
                  return next;
                })
              }
              idPrefix={idPrefix}
              destinationHost={destinationHost}
            />
          )}
        </div>
      )}
    </div>
  );
}

function PlatformOverridePanel({
  platform,
  overrides,
  defaults,
  onChange,
  onClear,
  idPrefix,
  destinationHost,
}: {
  platform: OgPlatform;
  overrides: OgOverrides;
  defaults: { title: string; description: string; imageUrl: string };
  onChange: (p: OgPlatform, key: "title" | "description" | "image_url", value: string) => void;
  onClear: (p: OgPlatform) => void;
  idPrefix: string;
  destinationHost: string;
}) {
  const o = overrides[platform] ?? {};
  const title = o.title ?? "";
  const description = o.description ?? "";
  const imageUrl = o.image_url ?? "";
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_240px]">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Leave a field blank to fall back to the Default tab value.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={() => onClear(platform)}
          >
            Clear all
          </Button>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${platform}-title`}>Title override</Label>
          <Input
            id={`${idPrefix}-${platform}-title`}
            value={title}
            onChange={(e) => onChange(platform, "title", e.target.value)}
            placeholder={defaults.title || "Uses default title"}
            maxLength={120}
            className="h-10 rounded-lg"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${platform}-desc`}>Description override</Label>
          <Textarea
            id={`${idPrefix}-${platform}-desc`}
            value={description}
            onChange={(e) => onChange(platform, "description", e.target.value)}
            placeholder={defaults.description || "Uses default description"}
            maxLength={300}
            rows={3}
            className="rounded-lg"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${platform}-image`}>Image override</Label>
          <OgImageField
            id={`${idPrefix}-${platform}-image`}
            value={imageUrl}
            onChange={(v) => onChange(platform, "image_url", v)}
            placeholder={defaults.imageUrl || "Uses default image"}
          />
        </div>
      </div>
      <div className="space-y-2">
        <div className="text-[10px] font-medium uppercase tracking-wider text-primary/80">
          {OG_PLATFORM_LABEL[platform]} preview
        </div>
        <PreviewCard
          title={title || defaults.title}
          description={description || defaults.description}
          imageUrl={imageUrl || defaults.imageUrl}
          destinationHost={destinationHost}
        />
      </div>
    </div>
  );
}
