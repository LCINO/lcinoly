import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link2,
  Loader2,
  GripVertical,
  Check,
  Palette,
  Upload,
  X,
  BarChart3,
  Eye,
  
  Type,
  AlignLeft,
  Pencil,
  Trash2,
  Share2,
  Image as ImageIcon,
  MapPin,
  Code2,
  Coffee,
  HandCoins,
  
  Mail,
  Rss,
  Youtube,
  Download,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUncategorizedLabel } from "@/hooks/use-uncategorized-label";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { verifyAvatarUpload } from "@/lib/avatar.functions";
import { validateAvatarFile, AVATAR_ALLOWED_MIME } from "@/lib/avatar-validation";
import { normalizeBioPageIds, type BioPageIdErrors } from "@/lib/bio-page-ids";
import { validateBioPageIds } from "@/lib/bio-page-ids.functions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { BIO_THEME_PRESETS, BIO_FONT_OPTIONS, BIO_TEMPLATES } from "@/lib/bio-themes";
import { BioPageView } from "@/components/BioPageView";
import {
  type BioBlock,
  type BlockType,
  type LinkButtonConfig,
  type TextBlockConfig,
  type SocialLinkConfig,
  type SocialPlatform,
  type ImageGalleryConfig,
  type MapAddressConfig,
  type EmbedCodeConfig,
  type KofiDonationConfig,
  type PaypalDonationConfig,
  type EmailCaptureConfig,
  type RssFeedConfig,
  type YoutubeVideosConfig,
  SOCIAL_PLATFORMS,
  socialPlatformMeta,
  detectEmbedType,
  normalizeDonationHandle,
  isValidDonationHandle,
  EMBED_DEFAULT_HEIGHT,
  EMBED_MIN_HEIGHT,
  EMBED_MAX_HEIGHT,
  KOFI_DEFAULT_LABEL,
  PAYPAL_DEFAULT_LABEL,
  EMAIL_CAPTURE_DEFAULT_HEADING,
  EMAIL_CAPTURE_DEFAULT_BUTTON,
} from "@/lib/bio-blocks";
import { ensureLinkForBio, isValidHttpUrl } from "@/lib/bio-link-create";
import { pickReadableBrandOn, pickReadableForeground } from "@/lib/brand-colors";
import { DomainSelect } from "@/components/DomainSelect";
import { useCustomDomains } from "@/hooks/use-custom-domains";


const USERNAME_RE = /^[a-z0-9-]{3,30}$/;
const BIO_MAX = 160;
const NO_FOLDER = "__none__";
const MAX_BG_BYTES = 5 * 1024 * 1024;
const HEADING_MAX = 120;
const PARAGRAPH_MAX = 500;
const LABEL_MAX = 80;

type Folder = { id: string; name: string };

type BioState = {
  username: string;
  bio_text: string;
  display_name: string;
  avatar_url: string;
  folder_id: string;
  theme_preset: string | null;
  background_color: string;
  gradient_color: string | null;
  background_image_url: string | null;
  text_color: string;
  font_family: string;
  display_template: string;
  facebook_pixel_id: string;
  google_analytics_id: string;
  show_cookie_consent: boolean;
  show_adult_warning: boolean;
  show_verified_icon: boolean;
  show_share_button: boolean;
  show_header: boolean;
  show_footer: boolean;
  brand_hover_style: "none" | "background_fill" | "element_color";
  domain_id: string | null;
  use_subdomain: boolean;
};


type EditorBlock = BioBlock;

const DEFAULTS: BioState = {
  username: "",
  bio_text: "",
  display_name: "",
  avatar_url: "",
  folder_id: NO_FOLDER,
  theme_preset: null,
  background_color: "#FFFFFF",
  gradient_color: null,
  background_image_url: null,
  text_color: "#000000",
  font_family: "Google Sans",
  display_template: "centered",
  facebook_pixel_id: "",
  google_analytics_id: "",
  show_cookie_consent: false,
  show_adult_warning: false,
  show_verified_icon: false,
  show_share_button: true,
  show_header: true,
  show_footer: true,
  brand_hover_style: "background_fill",
  domain_id: null,
  use_subdomain: false,
};


function tempId(): string {
  return `tmp_${Math.random().toString(36).slice(2, 10)}`;
}

export function BioPageCard({ bioPageId }: { bioPageId: string }) {
  const { user } = useAuth();
  const { label: uncategorizedLabel } = useUncategorizedLabel("bio");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [state, setState] = useState<BioState>(DEFAULTS);
  const [initialUsername, setInitialUsername] = useState<string>("");
  const [folders, setFolders] = useState<Folder[]>([]);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [idErrors, setIdErrors] = useState<BioPageIdErrors>({});
  const verifyAvatar = useServerFn(verifyAvatarUpload);
  const validateIds = useServerFn(validateBioPageIds);
  const [stats, setStats] = useState<{ total: number; last_7d: number }>({ total: 0, last_7d: 0 });

  const [blocks, setBlocks] = useState<EditorBlock[]>([]);
  const [savingBlocks, setSavingBlocks] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  // AI bio-description suggestion
  const [bioAbout, setBioAbout] = useState("");
  const [bioSuggesting, setBioSuggesting] = useState(false);
  const [bioSuggestion, setBioSuggestion] = useState<string | null>(null);
  const [nameSuggestion, setNameSuggestion] = useState<string | null>(null);
  const [bioSuggestError, setBioSuggestError] = useState<string | null>(null);

  // AI avatar generation
  const [avatarGenerating, setAvatarGenerating] = useState(false);
  const [avatarSuggestion, setAvatarSuggestion] = useState<
    { url: string; via: "ai_image" | "fallback_svg" } | null
  >(null);
  const [avatarGenError, setAvatarGenError] = useState<string | null>(null);

  // AI theme generator
  const [themePrompt, setThemePrompt] = useState("");
  const [themeGenerating, setThemeGenerating] = useState(false);
  const [themeGenError, setThemeGenError] = useState<string | null>(null);
  const [themeSuggestion, setThemeSuggestion] = useState<
    | {
        background_color: string;
        text_color: string;
        gradient_overlay: boolean;
        gradient_end_color: string;
        font_family: string;
        background_image_url: string | null;
        via_image: "ai_image" | "none";
      }
    | null
  >(null);

  

  
  const [addingType, setAddingType] = useState<BlockType | null>(null);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const previewRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedBlockId) return;
    const t = window.setTimeout(() => setSelectedBlockId(null), 1600);
    return () => window.clearTimeout(t);
  }, [selectedBlockId]);

  const selectBlockInPreview = (id: string) => {
    setSelectedBlockId(id);
    // Defer to next frame so the highlight class is applied before scroll.
    requestAnimationFrame(() => {
      const root = previewRootRef.current;
      if (!root) return;
      const el = root.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };


  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const previewUsername = state.username.trim() || "your-username";
  const patch = (p: Partial<BioState>) => setState((s) => ({ ...s, ...p }));

  // Domain list used for computing the live URL preview near the domain
  // selector. `DomainSelect` also loads this list internally; the hook is
  // cheap so we accept the small duplication.
  const { domains: allDomains } = useCustomDomains();
  const selectedDomain = state.domain_id
    ? allDomains.find((d) => d.id === state.domain_id) ?? null
    : null;
  const isDefaultDomain = !selectedDomain;
  const effectiveUseSubdomainPreview = !isDefaultDomain && state.use_subdomain;
  const bioUrlPreview = isDefaultDomain
    ? `${origin}/${previewUsername}`
    : effectiveUseSubdomainPreview
      ? `https://bio.${selectedDomain!.domain}/${previewUsername}`
      : `https://${selectedDomain!.domain}/${previewUsername}`;


  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const [{ data: page }, { data: blockRows }, { data: fs }, { data: statRows }] =
        await Promise.all([
          supabase.from("bio_pages").select("*").eq("id", bioPageId).eq("user_id", user.id).maybeSingle(),
          supabase.from("bio_page_blocks").select("id, block_type, config, display_order").eq("bio_page_id", bioPageId).order("display_order", { ascending: true }),
          supabase.from("bio_folders").select("id, name").eq("user_id", user.id).order("name"),
          supabase.rpc("get_bio_page_view_counts", { _bio_page_ids: [bioPageId] }),
        ]);
      if (cancelled) return;
      if (!page) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const p = page as Record<string, unknown> as Partial<BioState> & { username: string };
      setState({
        username: p.username,
        bio_text: (p.bio_text as string) ?? "",
        display_name: (p.display_name as string) ?? "",
        avatar_url: (p.avatar_url as string) ?? "",
        folder_id: (p.folder_id as string) ?? NO_FOLDER,
        theme_preset: (p.theme_preset as string) ?? null,
        background_color: (p.background_color as string) ?? "#FFFFFF",
        gradient_color: (p.gradient_color as string) ?? null,
        background_image_url: (p.background_image_url as string) ?? null,
        text_color: (p.text_color as string) ?? "#000000",
        font_family: (p.font_family as string) ?? "Google Sans",
        display_template: (p.display_template as string) ?? "centered",
        facebook_pixel_id: (p.facebook_pixel_id as string) ?? "",
        google_analytics_id: (p.google_analytics_id as string) ?? "",
        show_cookie_consent: !!p.show_cookie_consent,
        show_adult_warning: !!p.show_adult_warning,
        show_verified_icon: !!p.show_verified_icon,
        show_share_button: p.show_share_button !== false,
        show_header: (p as { show_header?: boolean }).show_header !== false,
        show_footer: (p as { show_footer?: boolean }).show_footer !== false,
        brand_hover_style: (() => {
          const s = (p as { brand_hover_style?: string }).brand_hover_style;
          if (s === "none" || s === "background_fill" || s === "element_color") return s;
          const legacy = (p as { brand_hover_enabled?: boolean }).brand_hover_enabled;
          return legacy === false ? "none" : "background_fill";
        })(),
        domain_id: (p as { domain_id?: string | null }).domain_id ?? null,
        use_subdomain: !!(p as { use_subdomain?: boolean }).use_subdomain,
      });

      setInitialUsername(p.username);
      setFolders((fs ?? []) as Folder[]);
      const stat = (statRows ?? [])[0] as { total: number; last_7d: number } | undefined;
      if (stat) setStats({ total: Number(stat.total), last_7d: Number(stat.last_7d) });

      // Hydrate link info for link_button blocks.
      const rawBlocks = (blockRows ?? []) as Array<{
        id: string;
        block_type: string;
        config: Record<string, unknown> | null;
        display_order: number;
      }>;
      const linkIds = Array.from(
        new Set(
          rawBlocks
            .filter((b) => b.block_type === "link_button")
            .map((b) => (b.config as LinkButtonConfig)?.link_id)
            .filter((v): v is string => typeof v === "string" && v.length > 0),
        ),
      );
      let linkMap = new Map<string, { short_code: string; original_url: string; title: string | null }>();
      if (linkIds.length > 0) {
        const { data: linkRows } = await supabase
          .from("links")
          .select("id, short_code, original_url, title")
          .in("id", linkIds);
        for (const l of linkRows ?? []) {
          linkMap.set(l.id, { short_code: l.short_code, original_url: l.original_url, title: l.title });
        }
      }
      const mapped: EditorBlock[] = rawBlocks.map((b) => {
        const cfg = (b.config ?? {}) as LinkButtonConfig | TextBlockConfig;
        const linkId = (cfg as LinkButtonConfig).link_id;
        const linked = typeof linkId === "string" ? linkMap.get(linkId) : undefined;
        return {
          id: b.id,
          type: b.block_type as BlockType,
          config: cfg,
          display_order: b.display_order,
          link_short_code: linked?.short_code ?? null,
          link_original_url: linked?.original_url ?? null,
          link_title: linked?.title ?? null,
        };
      });
      setBlocks(mapped);
      setDirty(false);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, bioPageId]);

  function onDragStart(idx: number) { setDragIndex(idx); }
  function onDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === idx) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(idx, 0, moved);
      return next;
    });
    setDragIndex(idx);
    setDirty(true);
  }
  function onDragEnd() { setDragIndex(null); }

  function addBlock(b: EditorBlock) {
    setBlocks((prev) => [...prev, b]);
    setDirty(true);
  }
  function updateBlock(id: string, updater: (b: EditorBlock) => EditorBlock) {
    setBlocks((prev) => prev.map((b) => (b.id === id ? updater(b) : b)));
    setDirty(true);
  }
  function removeBlock(id: string) {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    setDirty(true);
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const uname = state.username.trim().toLowerCase();
    setUsernameError(null);

    if (!USERNAME_RE.test(uname)) {
      setUsernameError("3–30 chars, lowercase letters, numbers, hyphens only.");
      return;
    }
    // If username changed OR domain/subdomain-mode changed, re-check uniqueness
    // (uniqueness is scoped by domain_id + use_subdomain rules on the server).
    if (uname !== initialUsername) {
      const { data: available, error: availErr } = await supabase.rpc(
        "is_username_available",
        {
          _username: uname,
          _exclude_bio_page_id: bioPageId,
          _domain_id: state.domain_id ?? undefined,
          _use_subdomain: state.use_subdomain,
        } as never,
      );
      if (availErr) { console.error("is_username_available RPC failed", availErr); toast.error("Could not check username availability"); return; }
      if (available === false) { setUsernameError("That username is already taken on this domain."); return; }
    }

    // "Use subdomain" only applies to a real custom domain.
    const effectiveUseSubdomain = state.domain_id ? state.use_subdomain : false;

    // Client-side guard: never send empty strings for UUID columns.
    const localIds = normalizeBioPageIds({
      folder_id: state.folder_id,
      domain_id: state.domain_id,
      folderSentinel: NO_FOLDER,
    });
    setIdErrors(localIds.errors);
    if (!localIds.ok) {
      toast.error("Please fix the highlighted fields before saving.");
      return;
    }

    // Server-side validation — authoritative check that the two UUID fields
    // are either a valid UUID or null before we hit the database.
    let serverIds: typeof localIds;
    try {
      serverIds = await validateIds({
        data: {
          folder_id: state.folder_id,
          domain_id: state.domain_id,
          folderSentinel: NO_FOLDER,
        },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not validate fields.");
      return;
    }
    if (!serverIds.ok) {
      setIdErrors(serverIds.errors);
      toast.error("Please fix the highlighted fields before saving.");
      return;
    }
    setIdErrors({});

    setSavingProfile(true);
    const { error } = await supabase
      .from("bio_pages")
      .update({
        username: uname,
        bio_text: state.bio_text.trim() || null,
        display_name: state.display_name.trim() || null,
        avatar_url: state.avatar_url.trim() || null,
        folder_id: serverIds.values.folder_id,
        theme_preset: state.theme_preset,
        background_color: state.background_color,
        gradient_color: state.gradient_color,
        background_image_url: state.background_image_url,
        text_color: state.text_color,
        font_family: state.font_family,
        display_template: state.display_template,
        facebook_pixel_id: state.facebook_pixel_id.trim() || null,
        google_analytics_id: state.google_analytics_id.trim() || null,
        show_cookie_consent: state.show_cookie_consent,
        show_adult_warning: state.show_adult_warning,
        show_verified_icon: state.show_verified_icon,
        show_share_button: state.show_share_button,
        show_header: state.show_header,
        show_footer: state.show_footer,
        brand_hover_style: state.brand_hover_style,
        domain_id: serverIds.values.domain_id,
        use_subdomain: effectiveUseSubdomain,
      } as never)

      .eq("id", bioPageId);
    setSavingProfile(false);
    if (error) { toast.error(error.message || "Failed to save"); return; }
    setInitialUsername(uname);
    patch({ username: uname, use_subdomain: effectiveUseSubdomain });
    toast.success("Bio page saved");
  }

  async function saveBlocks() {
    if (!user) return;
    setSavingBlocks(true);
    // Replace-all pattern: delete existing rows, insert current ordered state.
    const { error: delErr } = await supabase
      .from("bio_page_blocks")
      .delete()
      .eq("bio_page_id", bioPageId);
    if (delErr) { setSavingBlocks(false); toast.error(delErr.message || "Failed to save"); return; }
    if (blocks.length > 0) {
      const rows = blocks.map((b, idx) => ({
        bio_page_id: bioPageId,
        block_type: b.type,
        config: b.config as never,
        display_order: idx,
      }));
      const { data: inserted, error: insErr } = await supabase
        .from("bio_page_blocks")
        .insert(rows)
        .select("id, display_order");
      if (insErr) { setSavingBlocks(false); toast.error(insErr.message || "Failed to save"); return; }
      // Refresh local IDs so future edits target the new rows.
      if (inserted) {
        const byOrder = new Map<number, string>();
        for (const r of inserted) byOrder.set(r.display_order, r.id);
        setBlocks((prev) => prev.map((b, i) => ({ ...b, id: byOrder.get(i) ?? b.id, display_order: i })));
      }
    }
    setSavingBlocks(false);
    setDirty(false);
    toast.success("Page content saved");

    // Fire-and-forget brand-color extraction for link_button destination
    // domains. Fails open — never blocks the save or surfaces errors.
    void (async () => {
      const seen = new Set<string>();
      for (const b of blocks) {
        if (b.type !== "link_button") continue;
        const raw = b.link_original_url ?? "";
        if (!raw) continue;
        try {
          const host = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname
            .toLowerCase().replace(/^www\./, "");
          if (!host || seen.has(host)) continue;
          seen.add(host);
          await supabase.functions.invoke("extract-domain-brand-color", { body: { domain: host } });
        } catch { /* ignore */ }
      }
    })();
  }

  async function onUploadBg(file: File) {
    if (!user) return;
    if (file.size > MAX_BG_BYTES) { toast.error("Image is too large (max 5MB)"); return; }
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast.error("Use jpg, png or webp"); return; }
    setUploadingBg(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/${bioPageId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("bio-backgrounds").upload(path, file, { upsert: true });
    if (error) { setUploadingBg(false); toast.error(error.message || "Upload failed"); return; }
    const { data } = supabase.storage.from("bio-backgrounds").getPublicUrl(path);
    patch({ background_image_url: data.publicUrl });
    setUploadingBg(false);
    toast.success("Background uploaded — remember to save");
  }

  async function onUploadAvatar(file: File) {
    if (!user) return;
    setAvatarError(null);

    // Client-side validation (shared rules).
    const clientErr = validateAvatarFile(file);
    if (clientErr) {
      setAvatarError(clientErr.message);
      return;
    }

    setUploadingAvatar(true);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${user.id}/avatar-${bioPageId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("bio-backgrounds")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) {
      setUploadingAvatar(false);
      setAvatarError(error.message || "Upload failed. Please try again.");
      return;
    }

    // Server-side verification — re-checks size and MIME on the stored object,
    // deletes and rejects anything that slipped past the client check.
    try {
      const { publicUrl } = await verifyAvatar({ data: { path } });
      patch({ avatar_url: publicUrl });
      toast.success("Avatar uploaded — remember to save");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Upload rejected by server.";
      setAvatarError(msg);
    } finally {
      setUploadingAvatar(false);
    }
  }


  const editingBlock = useMemo(
    () => (editingBlockId ? blocks.find((b) => b.id === editingBlockId) ?? null : null),
    [editingBlockId, blocks],
  );

  if (notFound) {
    return (
      <Card className="premium-card">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          This bio page doesn't exist or was deleted.
        </CardContent>
      </Card>
    );
  }


  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6 lg:items-start">
      <div className="min-w-0 space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">

        <Card className="premium-card">
          <CardContent className="flex items-center gap-3 py-4">
            <Eye className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Total views</p>
              <p className="text-xl font-semibold">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="premium-card">
          <CardContent className="flex items-center gap-3 py-4">
            <BarChart3 className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Views (last 7 days)</p>
              <p className="text-xl font-semibold">{stats.last_7d}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="premium-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Bio page details</CardTitle>
          </div>
          <CardDescription>Public URL, description, page content, appearance and settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <form onSubmit={saveDetails} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value={state.username} onChange={(e) => patch({ username: e.target.value })} placeholder="your-handle" maxLength={30} disabled={loading} aria-invalid={!!usernameError} autoCapitalize="none" autoCorrect="off" />
              {usernameError && <p className="text-sm text-destructive">{usernameError}</p>}
            </div>

            <DomainSelect
              id="bio-domain"
              label="Domain"
              value={state.domain_id}
              onChange={(v) => {
                setIdErrors((prev) => ({ ...prev, domain_id: undefined }));
                patch({ domain_id: v, use_subdomain: v ? state.use_subdomain : false });
              }}
              disabled={loading}
              helperText="Choose which of your verified domains this bio page lives on."
            />
            {idErrors.domain_id && (
              <p role="alert" className="text-xs font-medium text-destructive">
                Domain: {idErrors.domain_id}
              </p>
            )}

            <div className="flex items-start justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
              <div className="min-w-0 space-y-0.5">
                <Label htmlFor="use-subdomain" className={isDefaultDomain ? "text-muted-foreground" : undefined}>
                  Use subdomain style
                </Label>
                <p className="text-xs text-muted-foreground">
                  {isDefaultDomain
                    ? "Only available on a custom domain."
                    : `Serve this page at bio.${selectedDomain!.domain}/${previewUsername} instead of ${selectedDomain!.domain}/${previewUsername}.`}
                </p>
              </div>
              <Switch
                id="use-subdomain"
                checked={!isDefaultDomain && state.use_subdomain}
                onCheckedChange={(v) => patch({ use_subdomain: v })}
                disabled={loading || isDefaultDomain}
              />
            </div>

            <p className="text-xs text-muted-foreground break-all">
              Your public page: <span className="font-medium text-foreground">{bioUrlPreview}</span>
            </p>



            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="display_name">Display name (optional)</Label>
                <Input id="display_name" value={state.display_name} onChange={(e) => patch({ display_name: e.target.value })} placeholder="Falls back to profile name" maxLength={80} disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="avatar_url">Avatar URL (optional)</Label>
                <div className="flex gap-2">
                  <Input id="avatar_url" value={state.avatar_url} onChange={(e) => patch({ avatar_url: e.target.value })} placeholder="Falls back to profile avatar" disabled={loading} aria-invalid={avatarError ? true : undefined} aria-describedby={avatarError ? "avatar_url_error" : "avatar_url_help"} />
                  <label className="shrink-0">
                    <input
                      type="file"
                      accept={AVATAR_ALLOWED_MIME.join(",")}
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) void onUploadAvatar(f); e.target.value = ""; }}
                    />
                    <Button asChild type="button" variant="outline" disabled={uploadingAvatar || loading}>
                      <span>{uploadingAvatar ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}</span>
                    </Button>
                  </label>
                </div>
                {state.avatar_url && (
                  <div className="flex items-center gap-2">
                    <img src={state.avatar_url} alt="Avatar preview" className="h-12 w-12 rounded-full border border-border/60 object-cover" />
                    <Button type="button" variant="ghost" size="sm" onClick={() => { patch({ avatar_url: "" }); setAvatarError(null); }}>
                      <X className="mr-1.5 h-4 w-4" /> Remove
                    </Button>
                  </div>
                )}
                {avatarError ? (
                  <p id="avatar_url_error" role="alert" className="text-xs font-medium text-destructive">{avatarError}</p>
                ) : (
                  <p id="avatar_url_help" className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5MB.</p>
                )}
              </div>

            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="bio_text">Bio description</Label>
              </div>
              <Textarea id="bio_text" value={state.bio_text} onChange={(e) => patch({ bio_text: e.target.value.slice(0, BIO_MAX) })} placeholder="A short line about you (optional)" rows={2} maxLength={BIO_MAX} disabled={loading} />
              <p className="text-xs text-muted-foreground text-right">{state.bio_text.length}/{BIO_MAX}</p>

              <div className="rounded-md border border-primary/20 bg-primary/[0.03] p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-medium text-foreground">Suggest with AI</span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={bioAbout}
                    onChange={(e) => setBioAbout(e.target.value.slice(0, 300))}
                    placeholder="e.g. I help small businesses grow their online presence"
                    disabled={loading || bioSuggesting}
                    className="h-9 text-sm"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 gap-1.5 shrink-0"
                    disabled={bioSuggesting || (!bioAbout.trim() && !state.display_name.trim() && blocks.length === 0)}
                    onClick={async () => {
                      setBioSuggesting(true);
                      setBioSuggestion(null);
                      setBioSuggestError(null);
                      try {
                        const headings: string[] = [];
                        const paragraphs: string[] = [];
                        const socialPlatforms: string[] = [];
                        for (const b of blocks) {
                          if (b.type === "heading") {
                            const t = (b.config as TextBlockConfig)?.text;
                            if (typeof t === "string" && t.trim()) headings.push(t.trim());
                          } else if (b.type === "paragraph") {
                            const t = (b.config as TextBlockConfig)?.text;
                            if (typeof t === "string" && t.trim()) paragraphs.push(t.trim());
                          } else if (b.type === "social_link") {
                            const p = (b.config as SocialLinkConfig)?.platform;
                            if (typeof p === "string") socialPlatforms.push(p);
                          }
                        }
                        const { data, error } = await supabase.functions.invoke("suggest-bio-description", {
                          body: {
                            about: bioAbout.trim(),
                            display_name: state.display_name,
                            username: state.username,
                            headings,
                            paragraphs,
                            social_platforms: socialPlatforms,
                          },
                        });
                        if (error || (data && typeof data === "object" && "error" in data)) {
                          setBioSuggestError("Couldn't generate — try again or enter manually.");
                        } else if (data && typeof data === "object") {
                          const d = data as { suggestion?: unknown; display_name?: unknown };
                          const s = typeof d.suggestion === "string" ? d.suggestion : "";
                          const n = typeof d.display_name === "string" ? d.display_name : "";
                          if (s) setBioSuggestion(s);
                          if (n) setNameSuggestion(n);
                          if (!s && !n) setBioSuggestError("Couldn't generate — try again or enter manually.");
                        } else {
                          setBioSuggestError("Couldn't generate — try again or enter manually.");
                        }
                      } catch {
                        setBioSuggestError("Couldn't generate — try again or enter manually.");
                      } finally {
                        setBioSuggesting(false);
                      }
                    }}
                  >
                    {bioSuggesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {bioSuggesting ? "Suggesting…" : "Suggest"}
                  </Button>
                </div>
                {bioSuggestError && (
                  <p className="text-[11px] text-destructive">{bioSuggestError}</p>
                )}
                {nameSuggestion && (
                  <div className="rounded-md border border-border/60 bg-background p-2 space-y-1.5">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Display name</p>
                    <p className="text-xs font-medium">{nameSuggestion}</p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                        onClick={() => {
                          patch({ display_name: nameSuggestion.slice(0, 80) });
                          setNameSuggestion(null);
                        }}
                      >
                        Use this
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        onClick={() => setNameSuggestion(null)}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )}
                {bioSuggestion && (
                  <div className="rounded-md border border-border/60 bg-background p-2 space-y-1.5">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Bio description</p>
                    <p className="text-xs">{bioSuggestion}</p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                        onClick={() => {
                          patch({ bio_text: bioSuggestion.slice(0, BIO_MAX) });
                          setBioSuggestion(null);
                        }}
                      >
                        Use this
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        onClick={() => setBioSuggestion(null)}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )}

                {/* Avatar generation */}
                <div className="pt-2 border-t border-border/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Avatar</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5"
                      disabled={avatarGenerating || loading}
                      onClick={async () => {
                        setAvatarGenerating(true);
                        setAvatarGenError(null);
                        setAvatarSuggestion(null);
                        try {
                          const { data, error } = await supabase.functions.invoke("generate-bio-avatar", {
                            body: {
                              display_name: state.display_name,
                              username: state.username,
                              about: bioAbout.trim(),
                            },
                          });
                          if (error || !data || (typeof data === "object" && "error" in data)) {
                            setAvatarGenError("Couldn't generate — try again.");
                          } else {
                            const d = data as { avatar_url?: string; generated_via?: "ai_image" | "fallback_svg" };
                            if (d.avatar_url && d.generated_via) {
                              setAvatarSuggestion({ url: d.avatar_url, via: d.generated_via });
                            } else {
                              setAvatarGenError("Couldn't generate — try again.");
                            }
                          }
                        } catch {
                          setAvatarGenError("Couldn't generate — try again.");
                        } finally {
                          setAvatarGenerating(false);
                        }
                      }}
                    >
                      {avatarGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {avatarGenerating ? "Generating…" : "Generate avatar"}
                    </Button>
                  </div>
                  {avatarGenError && (
                    <p className="text-[11px] text-destructive">{avatarGenError}</p>
                  )}
                  {avatarSuggestion && (
                    <div className="flex items-center gap-3 rounded-md border border-border/60 bg-background p-2">
                      <img
                        src={avatarSuggestion.url}
                        alt="Generated avatar preview"
                        className="h-14 w-14 rounded-full border border-border/60 object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-muted-foreground">
                          {avatarSuggestion.via === "ai_image" ? "Generated with AI" : "Initials fallback (AI unavailable)"}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                            onClick={() => {
                              patch({ avatar_url: avatarSuggestion.url });
                              setAvatarSuggestion(null);
                              toast.success("Avatar applied — remember to save");
                            }}
                          >
                            Use this
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-muted-foreground"
                            onClick={() => setAvatarSuggestion(null)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Folder</Label>
              {(() => {
                // Fallback: if the saved folder_id is null, missing, or points
                // to a folder that hasn't loaded yet (or was deleted/renamed),
                // treat the selection as "Uncategorized" for display purposes
                // without dropping the underlying value from state until the
                // user actively changes it.
                const hasMatch =
                  state.folder_id === NO_FOLDER ||
                  folders.some((f) => f.id === state.folder_id);
                const effectiveValue = hasMatch ? state.folder_id : NO_FOLDER;
                return (
                  <Select
                    // Force remount when folders/selection load so Radix
                    // Select's trigger label reflects the newly-mounted
                    // SelectItem for the saved folder. Without this, the
                    // trigger keeps showing the initial "Uncategorized"
                    // label from before the folder list loaded.
                    key={`folder-select:${folders.length}:${effectiveValue}`}
                    value={effectiveValue}
                    onValueChange={(v) => {
                      setIdErrors((prev) => ({ ...prev, folder_id: undefined }));
                      patch({ folder_id: v });
                    }}
                    disabled={loading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={uncategorizedLabel} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_FOLDER}>{uncategorizedLabel}</SelectItem>
                      {folders.map((f) => (
                        <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              })()}
              {idErrors.folder_id && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  Folder: {idErrors.folder_id}
                </p>
              )}
            </div>

            {/* Customize Appearance */}
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2"><Palette className="h-4 w-4" /> Customize appearance</span>
                  <span className="text-xs text-muted-foreground">Show / hide</span>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-5 pt-4">
                {/* AI Theme Generator */}
                <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">AI theme generator</p>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={themePrompt}
                      onChange={(e) => setThemePrompt(e.target.value.slice(0, 300))}
                      placeholder="Describe the vibe — e.g. 'clean tech startup, blue and white'"
                      disabled={themeGenerating || loading}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 gap-1.5 shrink-0"
                      disabled={themeGenerating || loading || !themePrompt.trim()}
                      onClick={async () => {
                        setThemeGenerating(true);
                        setThemeGenError(null);
                        setThemeSuggestion(null);
                        try {
                          const { data, error } = await supabase.functions.invoke("generate-bio-theme", {
                            body: {
                              description: themePrompt.trim(),
                              display_name: state.display_name,
                              username: state.username,
                              about: bioAbout.trim() || state.bio_text,
                              font_options: BIO_FONT_OPTIONS,
                            },
                          });
                          if (error || !data || (typeof data === "object" && "error" in data)) {
                            setThemeGenError("Couldn't generate — try again.");
                          } else {
                            const d = data as {
                              background_color?: string;
                              text_color?: string;
                              gradient_overlay?: boolean;
                              gradient_end_color?: string;
                              font_family?: string;
                              background_image_url?: string | null;
                              generated_via?: { image?: "ai_image" | "none" };
                            };
                            if (d.background_color && d.text_color && d.font_family) {
                              setThemeSuggestion({
                                background_color: d.background_color,
                                text_color: d.text_color,
                                gradient_overlay: !!d.gradient_overlay,
                                gradient_end_color: d.gradient_end_color ?? d.background_color,
                                font_family: d.font_family,
                                background_image_url: d.background_image_url ?? null,
                                via_image: d.generated_via?.image ?? "none",
                              });
                            } else {
                              setThemeGenError("Couldn't generate — try again.");
                            }
                          }
                        } catch {
                          setThemeGenError("Couldn't generate — try again.");
                        } finally {
                          setThemeGenerating(false);
                        }
                      }}
                    >
                      {themeGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {themeGenerating ? "Generating…" : "Generate"}
                    </Button>
                  </div>
                  {themeGenError && <p className="text-[11px] text-destructive">{themeGenError}</p>}
                  {themeSuggestion && (
                    <div className="space-y-2 rounded-md border border-border/60 bg-background p-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-14 w-24 rounded-md border border-border/60 flex items-center justify-center text-xs font-medium"
                          style={{
                            background: themeSuggestion.gradient_overlay
                              ? `linear-gradient(135deg, ${themeSuggestion.background_color}, ${themeSuggestion.gradient_end_color})`
                              : themeSuggestion.background_color,
                            color: themeSuggestion.text_color,
                            fontFamily: themeSuggestion.font_family,
                          }}
                        >
                          Aa
                        </div>
                        <div className="flex-1 min-w-0 text-xs space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-block h-3 w-3 rounded border border-border/60" style={{ background: themeSuggestion.background_color }} />
                            <span className="font-mono text-[10px]">{themeSuggestion.background_color}</span>
                            {themeSuggestion.gradient_overlay && (
                              <>
                                <span className="text-muted-foreground">→</span>
                                <span className="inline-block h-3 w-3 rounded border border-border/60" style={{ background: themeSuggestion.gradient_end_color }} />
                                <span className="font-mono text-[10px]">{themeSuggestion.gradient_end_color}</span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-block h-3 w-3 rounded border border-border/60" style={{ background: themeSuggestion.text_color }} />
                            <span className="font-mono text-[10px]">{themeSuggestion.text_color}</span>
                            <span className="text-muted-foreground">text</span>
                          </div>
                          <div className="text-muted-foreground truncate">Font: {themeSuggestion.font_family}</div>
                        </div>
                        {themeSuggestion.background_image_url && (
                          <img
                            src={themeSuggestion.background_image_url}
                            alt="Generated background"
                            className="h-14 w-20 rounded-md border border-border/60 object-cover"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Background image: {themeSuggestion.via_image === "ai_image" ? "AI-generated" : "none (colors only)"}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            patch({
                              theme_preset: null,
                              background_color: themeSuggestion.background_color,
                              text_color: themeSuggestion.text_color,
                              gradient_color: themeSuggestion.gradient_overlay ? themeSuggestion.gradient_end_color : null,
                              font_family: themeSuggestion.font_family,
                              ...(themeSuggestion.background_image_url
                                ? { background_image_url: themeSuggestion.background_image_url }
                                : {}),
                            });
                            setThemeSuggestion(null);
                          }}
                        >
                          Apply this theme
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-muted-foreground"
                          onClick={() => setThemeSuggestion(null)}
                        >
                          Discard
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Preset themes</Label>

                  <div className="flex flex-wrap gap-2">
                    {BIO_THEME_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => patch({
                          theme_preset: p.id,
                          background_color: p.background_color,
                          gradient_color: p.gradient_color,
                          text_color: p.text_color,
                        })}
                        className={`h-11 w-11 rounded-lg border-2 transition ${state.theme_preset === p.id ? "border-primary ring-2 ring-primary/30" : "border-border/60"}`}
                        style={{
                          background: p.gradient_color
                            ? `linear-gradient(135deg, ${p.background_color}, ${p.gradient_color})`
                            : p.background_color,
                        }}
                        aria-label={p.label}
                        title={p.label}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ColorField label="Background color" value={state.background_color} onChange={(v) => patch({ background_color: v, theme_preset: null })} />
                  <ColorField label="Text color" value={state.text_color} onChange={(v) => patch({ text_color: v, theme_preset: null })} />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="grad-toggle">Gradient overlay</Label>
                    <Switch
                      id="grad-toggle"
                      checked={state.gradient_color !== null}
                      onCheckedChange={(v) => patch({ gradient_color: v ? (state.gradient_color ?? "#8B5CF6") : null, theme_preset: null })}
                    />
                  </div>
                  {state.gradient_color !== null && (
                    <ColorField label="Gradient end color" value={state.gradient_color} onChange={(v) => patch({ gradient_color: v, theme_preset: null })} />
                  )}
                </div>

                <BackgroundImageField
                  value={state.background_image_url}
                  onChange={(v) => patch({ background_image_url: v })}
                  onUploadFile={onUploadBg}
                  uploading={uploadingBg}
                />


                <div className="space-y-2">
                  <Label>Font family</Label>
                  <Select value={state.font_family} onValueChange={(v) => patch({ font_family: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {BIO_FONT_OPTIONS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Layout template</Label>
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {BIO_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => patch({ display_template: t.id })}
                        title={t.hint}
                        className={`rounded-lg border-2 p-3 text-left transition ${state.display_template === t.id ? "border-primary ring-2 ring-primary/30" : "border-border/60"}`}
                      >
                        <div className="mb-2 flex h-16 items-center justify-center rounded bg-muted overflow-hidden">
                          {t.id === "centered" && (
                            <div className="flex flex-col items-center gap-1">
                              <div className="h-4 w-4 rounded-full bg-foreground/40" />
                              <div className="h-1.5 w-10 rounded bg-foreground/30" />
                              <div className="h-1.5 w-8 rounded bg-foreground/20" />
                            </div>
                          )}
                          {t.id === "list" && (
                            <div className="flex w-full items-center gap-2 px-3">
                              <div className="h-4 w-4 rounded-full bg-foreground/40" />
                              <div className="space-y-1">
                                <div className="h-1.5 w-12 rounded bg-foreground/30" />
                                <div className="h-1.5 w-8 rounded bg-foreground/20" />
                              </div>
                            </div>
                          )}
                          {t.id === "grid" && (
                            <div className="grid grid-cols-2 gap-1">
                              <div className="h-4 w-4 rounded bg-foreground/30" />
                              <div className="h-4 w-4 rounded bg-foreground/30" />
                              <div className="h-4 w-4 rounded bg-foreground/30" />
                              <div className="h-4 w-4 rounded bg-foreground/30" />
                            </div>
                          )}
                          {t.id === "card-stack" && (
                            <div className="relative h-10 w-14">
                              <div className="absolute left-0 top-0 h-4 w-14 rounded bg-foreground/40" />
                              <div className="absolute left-0 top-3 h-4 w-14 rounded bg-foreground/30" />
                              <div className="absolute left-0 top-6 h-4 w-14 rounded bg-foreground/20" />
                            </div>
                          )}
                          {t.id === "minimal" && (
                            <div className="flex flex-col gap-1.5">
                              <div className="h-1 w-14 rounded bg-foreground/40" />
                              <div className="h-[2px] w-10 bg-foreground/30" />
                              <div className="h-[2px] w-8 bg-foreground/30" />
                              <div className="h-[2px] w-12 bg-foreground/30" />
                            </div>
                          )}
                          {t.id === "profile-card" && (
                            <div className="flex w-full flex-col gap-1 px-3">
                              <div className="flex items-center gap-1.5 rounded bg-foreground/10 p-1">
                                <div className="h-3 w-3 rounded-full bg-foreground/40" />
                                <div className="space-y-0.5">
                                  <div className="h-[2px] w-8 rounded bg-foreground/30" />
                                  <div className="h-[2px] w-6 rounded bg-foreground/20" />
                                </div>
                              </div>
                              <div className="h-1.5 w-full rounded bg-foreground/25" />
                              <div className="h-1.5 w-full rounded bg-foreground/25" />
                            </div>
                          )}
                          {t.id === "banner" && (
                            <div className="flex w-full flex-col gap-1">
                              <div className="relative h-4 w-full bg-foreground/30">
                                <div className="absolute left-1/2 -bottom-1 h-3 w-3 -translate-x-1/2 rounded-full bg-foreground/60 ring-1 ring-background" />
                              </div>
                              <div className="mt-2 flex flex-col items-center gap-0.5">
                                <div className="h-1 w-10 rounded bg-foreground/30" />
                                <div className="h-1.5 w-12 rounded bg-foreground/25" />
                              </div>
                            </div>
                          )}
                          {t.id === "split" && (
                            <div className="grid w-full grid-cols-2 gap-1 px-3">
                              <div className="flex flex-col items-center gap-1">
                                <div className="h-3 w-3 rounded-full bg-foreground/40" />
                                <div className="h-1 w-6 rounded bg-foreground/25" />
                              </div>
                              <div className="space-y-1">
                                <div className="h-1.5 w-full rounded bg-foreground/30" />
                                <div className="h-1.5 w-full rounded bg-foreground/30" />
                                <div className="h-1.5 w-full rounded bg-foreground/30" />
                              </div>
                            </div>
                          )}
                          {t.id === "bento" && (
                            <div className="grid w-14 grid-cols-3 gap-0.5">
                              <div className="col-span-3 h-1.5 rounded bg-foreground/30" />
                              <div className="col-span-2 row-span-2 h-6 rounded bg-foreground/40" />
                              <div className="h-2.5 rounded bg-foreground/25" />
                              <div className="h-2.5 rounded bg-foreground/25" />
                            </div>
                          )}
                          {t.id === "tabs" && (
                            <div className="flex w-full flex-col gap-1 px-3">
                              <div className="flex gap-1">
                                <div className="h-2 w-6 rounded bg-foreground/40" />
                                <div className="h-2 w-6 rounded bg-foreground/20" />
                                <div className="h-2 w-6 rounded bg-foreground/20" />
                              </div>
                              <div className="mt-1 h-1.5 w-full rounded bg-foreground/25" />
                              <div className="h-1.5 w-full rounded bg-foreground/25" />
                            </div>
                          )}
                          {t.id === "compact-chips" && (
                            <div className="flex w-full flex-wrap justify-center gap-1 px-3">
                              <div className="h-2 w-6 rounded-full bg-foreground/35" />
                              <div className="h-2 w-8 rounded-full bg-foreground/35" />
                              <div className="h-2 w-5 rounded-full bg-foreground/35" />
                              <div className="h-2 w-7 rounded-full bg-foreground/35" />
                              <div className="h-2 w-6 rounded-full bg-foreground/35" />
                            </div>
                          )}
                          {t.id === "story" && (
                            <div className="relative h-12 w-10 overflow-hidden rounded bg-gradient-to-b from-foreground/30 to-foreground/60">
                              <div className="absolute left-1/2 top-2 h-2 w-2 -translate-x-1/2 rounded-full bg-background/80" />
                              <div className="absolute inset-x-1 bottom-1 space-y-0.5">
                                <div className="h-[2px] w-full rounded bg-background/70" />
                                <div className="h-[2px] w-3/4 rounded bg-background/60" />
                              </div>
                            </div>
                          )}
                        </div>
                        <p className="text-sm font-medium">{t.label}</p>
                        {t.hint && (
                          <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground">{t.hint}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

              </CollapsibleContent>
            </Collapsible>

            {/* Tracking pixels */}
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-between">
                  <span>Tracking pixels (optional)</span>
                  <span className="text-xs text-muted-foreground">Show / hide</span>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="fb-pixel">Facebook Pixel ID</Label>
                  <Input id="fb-pixel" value={state.facebook_pixel_id} onChange={(e) => patch({ facebook_pixel_id: e.target.value })} placeholder="1234567890123456" />
                  <p className="text-xs text-muted-foreground">15–16 digit ID from Facebook Events Manager.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ga-id">Google Analytics ID (GA4)</Label>
                  <Input id="ga-id" value={state.google_analytics_id} onChange={(e) => patch({ google_analytics_id: e.target.value })} placeholder="G-XXXXXXXXXX" />
                  <p className="text-xs text-muted-foreground">Format: G-XXXXXXXXXX (GA4 Measurement ID).</p>
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* Page settings toggles */}
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-between">
                  <span>Page settings</span>
                  <span className="text-xs text-muted-foreground">Show / hide</span>
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 pt-4">
                <ToggleRow label="Show cookie consent banner" checked={state.show_cookie_consent} onChange={(v) => patch({ show_cookie_consent: v })} />
                <ToggleRow label="Show adult content warning" checked={state.show_adult_warning} onChange={(v) => patch({ show_adult_warning: v })} />
                <ToggleRow label="Show verified badge" checked={state.show_verified_icon} onChange={(v) => patch({ show_verified_icon: v })} />
                <ToggleRow label="Show share button" checked={state.show_share_button} onChange={(v) => patch({ show_share_button: v })} />
                <ToggleRow label="Show header" checked={state.show_header} onChange={(v) => patch({ show_header: v })} />
                <ToggleRow label="Show footer" checked={state.show_footer} onChange={(v) => patch({ show_footer: v })} />
                <div className="flex items-center justify-between gap-3">
                  <Label className="text-sm">Brand color hover effect</Label>
                  <Select
                    value={state.brand_hover_style}
                    onValueChange={(v) => patch({ brand_hover_style: v as "none" | "background_fill" | "element_color" })}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="background_fill">Background Fill</SelectItem>
                      <SelectItem value="element_color">Element Color</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

              </CollapsibleContent>
            </Collapsible>

            <Button type="submit" disabled={loading || savingProfile}>
              {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save details
            </Button>
          </form>

          {/* Page content — block builder */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold">Page content</h3>
              <p className="text-xs text-muted-foreground">
                Build your bio page from stackable blocks — drag to reorder.
              </p>
            </div>

            {/* Always-visible block picker */}
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-4">
              <BlockPickerSection
                title="Basics"
                items={[
                  { type: "link_button", icon: <Link2 className="h-4 w-4" />, label: "Link Button" },
                  { type: "heading", icon: <Type className="h-4 w-4" />, label: "Heading" },
                  { type: "paragraph", icon: <AlignLeft className="h-4 w-4" />, label: "Paragraph" },
                ]}
                onPick={setAddingType}
              />
              <BlockPickerSection
                title="Media"
                items={[
                  { type: "social_link", icon: <Share2 className="h-4 w-4" />, label: "Social Link" },
                  { type: "image_gallery", icon: <ImageIcon className="h-4 w-4" />, label: "Image Gallery" },
                  { type: "map_address", icon: <MapPin className="h-4 w-4" />, label: "Map Address" },
                ]}
                onPick={setAddingType}
              />
              <BlockPickerSection
                title="Embeds"
                items={[
                  { type: "embed_code", icon: <Code2 className="h-4 w-4" />, label: "Embed Code" },
                  { type: "rss_feed", icon: <Rss className="h-4 w-4" />, label: "RSS Feed" },
                  { type: "youtube_videos", icon: <Youtube className="h-4 w-4" />, label: "YouTube Videos" },
                ]}
                onPick={setAddingType}
              />
              <BlockPickerSection
                title="Audience"
                items={[
                  { type: "email_capture", icon: <Mail className="h-4 w-4" />, label: "Email Capture" },
                ]}
                onPick={setAddingType}
              />
              <BlockPickerSection
                title="Sells & donations"
                items={[
                  { type: "kofi_donation", icon: <Coffee className="h-4 w-4" />, label: "Ko-fi Donation" },
                  { type: "paypal_donation", icon: <HandCoins className="h-4 w-4" />, label: "PayPal Donation" },
                ]}
                onPick={setAddingType}
              />
            </div>

            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading content…
              </div>
            ) : blocks.length === 0 ? (
              <div className="rounded-md border border-dashed border-border/60 px-4 py-8 text-center text-sm text-muted-foreground">
                No blocks yet. Pick a block type above to start.
              </div>
            ) : (
              <ul className="space-y-1.5">
                {blocks.map((b, idx) => (
                  <li
                    key={b.id}
                    draggable
                    onDragStart={() => onDragStart(idx)}
                    onDragOver={(e) => onDragOver(e, idx)}
                    onDragEnd={onDragEnd}
                    onClick={() => selectBlockInPreview(b.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border bg-card px-2.5 py-2 transition-colors ${
                      selectedBlockId === b.id
                        ? "border-primary ring-1 ring-primary/40"
                        : "border-border/60 hover:border-border"
                    } ${dragIndex === idx ? "opacity-60" : ""}`}
                  >
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab shrink-0" />
                    <BlockTypeIcon type={b.type} />
                    <div className="min-w-0 flex-1">
                      <BlockPreviewLine block={b} />
                    </div>

                    <Button
                      size="icon"
                      type="button"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => setEditingBlockId(b.id)}
                      aria-label="Edit block"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      type="button"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => removeBlock(b.id)}
                      aria-label="Delete block"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <Button
              onClick={saveBlocks}
              disabled={savingBlocks || !dirty}
              type="button"
            >
              {savingBlocks ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              Save page content
            </Button>
          </div>
        </CardContent>
      </Card>
      </div>

      {/* Right column: sticky live preview — top always visible; scrolls with page once taller than viewport */}
      <aside className="mt-6 lg:mt-0 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">

        <Card className="premium-card">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-primary" />
              <CardTitle className="text-sm">Live preview</CardTitle>
            </div>
            <CardDescription className="text-xs">Reflects your unsaved changes in real time.</CardDescription>
          </CardHeader>
          <CardContent>
            <div ref={previewRootRef} className="rounded-lg border border-border/60 bg-background flex flex-col">
              {state.show_header && (
                <div className="flex h-8 shrink-0 items-center justify-between border-b border-border/60 bg-background px-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                    <Link2 className="h-3.5 w-3.5 text-primary" />
                    <span>Lcinoly</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="h-4 w-4 rounded-full bg-muted" />
                    <div className="h-4 w-4 rounded-full bg-muted" />
                  </div>
                </div>
              )}
              <div className="flex-1">

                <BioPageView
                  previewMode
                  highlightedBlockId={selectedBlockId}

                  profile={{
                    display_name: state.display_name || null,
                    avatar_url: state.avatar_url || null,
                    bio_text: state.bio_text || null,
                    username: previewUsername,
                    background_color: state.background_color,
                    gradient_color: state.gradient_color,
                    background_image_url: state.background_image_url,
                    text_color: state.text_color,
                    font_family: state.font_family,
                    display_template: state.display_template,
                    show_verified_icon: state.show_verified_icon,
                    show_share_button: state.show_share_button,
                    brand_hover_style: state.brand_hover_style,
                  }}
                  blocks={blocks.length ? blocks : [
                    { id: "demo1", type: "heading", config: { text: "My links" }, display_order: 0 },
                    {
                      id: "demo2",
                      type: "link_button",
                      config: { link_id: null, custom_label: "Example link" },
                      display_order: 1,
                      link_short_code: "demo",
                      link_original_url: "https://example.com",
                      link_title: "Example link",
                    },
                  ]}
                />
              </div>
              {state.show_footer && (
                <p className="shrink-0 border-t border-border/60 bg-background py-2 text-center text-[9px] uppercase tracking-widest text-muted-foreground/60">
                  Powered by Lcinoly
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </aside>


      {/* Add / edit dialogs */}
      {addingType === "link_button" && (
        <LinkButtonDialog
          open
          block={null}
          brandHoverStyle={state.brand_hover_style}
          backgroundColor={state.background_color}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "heading" && (
        <TextBlockDialog
          open
          kind="heading"
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "paragraph" && (
        <TextBlockDialog
          open
          kind="paragraph"
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "social_link" && (
        <SocialLinkDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "image_gallery" && (
        <ImageGalleryDialog
          open
          block={null}
          bioPageId={bioPageId}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "map_address" && (
        <MapAddressDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "embed_code" && (
        <EmbedCodeDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "kofi_donation" && (
        <DonationDialog
          open
          kind="kofi_donation"
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "paypal_donation" && (
        <DonationDialog
          open
          kind="paypal_donation"
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "email_capture" && (
        <EmailCaptureDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "rss_feed" && (
        <RssFeedDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}
      {addingType === "youtube_videos" && (
        <YoutubeVideosDialog
          open
          block={null}
          onClose={() => setAddingType(null)}
          onSubmit={(b) => { addBlock(b); setAddingType(null); }}
        />
      )}

      {editingBlock && editingBlock.type === "link_button" && (
        <LinkButtonDialog
          open
          block={editingBlock}
          brandHoverStyle={state.brand_hover_style}
          backgroundColor={state.background_color}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && (editingBlock.type === "heading" || editingBlock.type === "paragraph") && (
        <TextBlockDialog
          open
          kind={editingBlock.type}
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "social_link" && (
        <SocialLinkDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "image_gallery" && (
        <ImageGalleryDialog
          open
          block={editingBlock}
          bioPageId={bioPageId}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "map_address" && (
        <MapAddressDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "embed_code" && (
        <EmbedCodeDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && (editingBlock.type === "kofi_donation" || editingBlock.type === "paypal_donation") && (
        <DonationDialog
          open
          kind={editingBlock.type}
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "email_capture" && (
        <EmailCaptureDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "rss_feed" && (
        <RssFeedDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
      {editingBlock && editingBlock.type === "youtube_videos" && (
        <YoutubeVideosDialog
          open
          block={editingBlock}
          onClose={() => setEditingBlockId(null)}
          onSubmit={(patched) => {
            updateBlock(editingBlock.id, () => ({ ...editingBlock, ...patched, id: editingBlock.id }));
            setEditingBlockId(null);
          }}
        />
      )}
    </div>
  );
}

function BlockPickerSection({
  title,
  items,
  onPick,
}: {
  title: string;
  items: Array<{ type: BlockType; icon: React.ReactNode; label: string }>;
  onPick: (t: BlockType) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {items.map((it) => (
          <button
            key={it.type}
            type="button"
            onClick={() => onPick(it.type)}
            className="flex items-center gap-2 rounded-md border border-border/60 bg-background px-2.5 py-2 text-left text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-accent hover:text-accent-foreground"
          >
            <span className="text-primary">{it.icon}</span>
            <span className="truncate">{it.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function BlockTypeIcon({ type }: { type: BlockType }) {
  if (type === "link_button") return <Link2 className="h-4 w-4 text-primary shrink-0" />;
  if (type === "heading") return <Type className="h-4 w-4 text-primary shrink-0" />;
  if (type === "paragraph") return <AlignLeft className="h-4 w-4 text-primary shrink-0" />;
  if (type === "social_link") return <Share2 className="h-4 w-4 text-primary shrink-0" />;
  if (type === "image_gallery") return <ImageIcon className="h-4 w-4 text-primary shrink-0" />;
  if (type === "map_address") return <MapPin className="h-4 w-4 text-primary shrink-0" />;
  if (type === "embed_code") return <Code2 className="h-4 w-4 text-primary shrink-0" />;
  if (type === "kofi_donation") return <Coffee className="h-4 w-4 text-primary shrink-0" />;
  if (type === "paypal_donation") return <HandCoins className="h-4 w-4 text-primary shrink-0" />;
  if (type === "email_capture") return <Mail className="h-4 w-4 text-primary shrink-0" />;
  if (type === "rss_feed") return <Rss className="h-4 w-4 text-primary shrink-0" />;
  if (type === "youtube_videos") return <Youtube className="h-4 w-4 text-primary shrink-0" />;
  return <AlignLeft className="h-4 w-4 text-primary shrink-0" />;
}

function BlockPreviewLine({ block }: { block: EditorBlock }) {
  if (block.type === "heading") {
    const t = ((block.config as TextBlockConfig).text ?? "").trim();
    return (
      <>
        <p className="truncate text-sm font-medium">{t || <span className="text-muted-foreground">Empty heading</span>}</p>
        <p className="truncate text-xs text-muted-foreground">Heading</p>
      </>
    );
  }
  if (block.type === "paragraph") {
    const t = ((block.config as TextBlockConfig).text ?? "").trim();
    return (
      <>
        <p className="truncate text-sm font-medium">{t || <span className="text-muted-foreground">Empty paragraph</span>}</p>
        <p className="truncate text-xs text-muted-foreground">Paragraph</p>
      </>
    );
  }
  if (block.type === "social_link") {
    const cfg = block.config as SocialLinkConfig;
    const meta = socialPlatformMeta(cfg.platform);
    const name =
      cfg.platform === "custom"
        ? (cfg.custom_icon_label ?? "").trim() || meta.label
        : meta.label;
    return (
      <>
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">
          Social · {(cfg.url ?? "").trim() || <span className="italic">no URL</span>}
        </p>
      </>
    );
  }
  if (block.type === "image_gallery") {
    const cfg = block.config as ImageGalleryConfig;
    const count = (cfg.image_urls ?? []).length;
    return (
      <>
        <p className="truncate text-sm font-medium">Image gallery</p>
        <p className="truncate text-xs text-muted-foreground">
          {count === 0 ? "No images" : `${count} image${count === 1 ? "" : "s"}`}
        </p>
      </>
    );
  }
  if (block.type === "map_address") {
    const cfg = block.config as MapAddressConfig;
    const label = (cfg.label ?? "").trim();
    const addr = (cfg.address ?? "").trim();
    return (
      <>
        <p className="truncate text-sm font-medium">{label || addr || "Map"}</p>
        <p className="truncate text-xs text-muted-foreground">
          Map · {addr || <span className="italic">no address</span>}
        </p>
      </>
    );
  }
  if (block.type === "embed_code") {
    const cfg = block.config as EmbedCodeConfig;
    const chars = (cfg.html ?? "").trim().length;
    return (
      <>
        <p className="truncate text-sm font-medium">Embed code</p>
        <p className="truncate text-xs text-muted-foreground">
          {chars === 0 ? "empty" : `${chars} chars`} · sandboxed iframe
        </p>
      </>
    );
  }
  if (block.type === "email_capture") {
    const cfg = block.config as EmailCaptureConfig;
    const h = (cfg.heading ?? "").trim() || EMAIL_CAPTURE_DEFAULT_HEADING;
    return (
      <>
        <p className="truncate text-sm font-medium">{h}</p>
        <p className="truncate text-xs text-muted-foreground">Email capture</p>
      </>
    );
  }
  if (block.type === "rss_feed") {
    const cfg = block.config as RssFeedConfig;
    return (
      <>
        <p className="truncate text-sm font-medium">{(cfg.heading ?? "").trim() || "RSS feed"}</p>
        <p className="truncate text-xs text-muted-foreground">
          RSS · {(cfg.feed_url ?? "").trim() || <span className="italic">no URL</span>}
        </p>
      </>
    );
  }
  if (block.type === "youtube_videos") {
    const cfg = block.config as YoutubeVideosConfig;
    return (
      <>
        <p className="truncate text-sm font-medium">{(cfg.heading ?? "").trim() || "YouTube videos"}</p>
        <p className="truncate text-xs text-muted-foreground">
          YouTube · {(cfg.channel_id_or_handle ?? "").trim() || <span className="italic">no channel</span>}
        </p>
      </>
    );
  }
  if (block.type === "kofi_donation" || block.type === "paypal_donation") {
    const isKofi = block.type === "kofi_donation";
    const cfg = block.config as KofiDonationConfig | PaypalDonationConfig;
    const handle = isKofi
      ? (cfg as KofiDonationConfig).kofi_username
      : (cfg as PaypalDonationConfig).paypal_username;
    const clean = (handle ?? "").trim();
    const label = (cfg.button_label ?? "").trim() || (isKofi ? KOFI_DEFAULT_LABEL : PAYPAL_DEFAULT_LABEL);
    return (
      <>
        <p className="truncate text-sm font-medium">{label}</p>
        <p className="truncate text-xs text-muted-foreground">
          {isKofi ? "Ko-fi" : "PayPal"} · {clean ? `@${clean}` : <span className="italic">no username</span>}
        </p>
      </>
    );
  }
  const cfg = block.config as LinkButtonConfig;
  const label = (cfg.custom_label ?? "").trim() || block.link_title || block.link_original_url || "Link button";
  return (
    <>
      <p className="truncate text-sm font-medium">{label}</p>
      <p className="truncate text-xs text-muted-foreground">
        {block.link_short_code ? `/${block.link_short_code}` : "Link button"}
        {cfg.embed_type ? ` · ${cfg.embed_type} embed` : ""}
      </p>
    </>
  );
}

function LinkButtonDialog({
  open,
  block,
  onClose,
  onSubmit,
  brandHoverStyle,
  backgroundColor,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
  brandHoverStyle: "none" | "background_fill" | "element_color";
  backgroundColor: string;
}) {
  const { user } = useAuth();
  const editing = !!block;
  const [url, setUrl] = useState(block?.link_original_url ?? "");
  const [label, setLabel] = useState(((block?.config as LinkButtonConfig)?.custom_label ?? "") as string);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brandColor, setBrandColor] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const canEditUrl = !editing;

  // Detect domain brand color (favicon-derived) with debounce; check cache first, then invoke edge fn.
  const host = useMemo(() => {
    const raw = url.trim();
    if (!raw) return null;
    try {
      return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname
        .toLowerCase().replace(/^www\./, "");
    } catch { return null; }
  }, [url]);

  useEffect(() => {
    if (!host) { setBrandColor(null); setDetecting(false); return; }
    let cancelled = false;
    setDetecting(true);
    setBrandColor(null);
    const t = setTimeout(async () => {
      try {
        const { data: cached } = await supabase
          .from("domain_brand_colors")
          .select("color_hex")
          .eq("domain", host)
          .maybeSingle();
        if (cancelled) return;
        if (cached?.color_hex) {
          setBrandColor(cached.color_hex);
          setDetecting(false);
          return;
        }
        const { data } = await supabase.functions.invoke("extract-domain-brand-color", { body: { domain: host } });
        if (cancelled) return;
        const c = (data as { ok?: boolean; color?: string } | null)?.color ?? null;
        setBrandColor(c);
      } catch { /* ignore */ }
      finally { if (!cancelled) setDetecting(false); }
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [host]);

  const previewLabel = label.trim() || block?.link_title || (host ?? "Link button");
  const hoverClass =
    brandHoverStyle === "none" || !brandColor
      ? ""
      : brandHoverStyle === "element_color"
        ? "brand-hover-outline"
        : "brand-hover-fill";
  const hoverStyle: React.CSSProperties = brandColor
    ? brandHoverStyle === "element_color"
      ? {
          ["--brand" as string]: brandColor,
          ["--brand-el" as string]: pickReadableBrandOn(brandColor, backgroundColor),
        } as React.CSSProperties
      : {
          ["--brand" as string]: brandColor,
          ["--brand-fg" as string]: pickReadableForeground(brandColor),
        } as React.CSSProperties
    : {};
  const favicon = host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!user) return;

    if (editing && block) {
      onSubmit({
        ...block,
        config: {
          ...(block.config as LinkButtonConfig),
          custom_label: label.trim() || null,
        },
      });
      return;
    }

    if (!isValidHttpUrl(url)) {
      setError("Enter a valid URL starting with http:// or https://");
      return;
    }
    setBusy(true);
    const result = await ensureLinkForBio(user.id, url, label.trim() || null);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
      return;
    }
    const { data: lr } = await supabase
      .from("links")
      .select("short_code, original_url, title")
      .eq("id", result.link_id)
      .maybeSingle();
    const embed = detectEmbedType(url.trim());
    const nb: EditorBlock = {
      id: tempId(),
      type: "link_button",
      config: {
        link_id: result.link_id,
        custom_label: label.trim() || null,
        embed_type: embed,
      },
      display_order: 0,
      link_short_code: lr?.short_code ?? null,
      link_original_url: lr?.original_url ?? url.trim(),
      link_title: lr?.title ?? null,
    };
    setBusy(false);
    onSubmit(nb);
    if (result.reused) toast.success("Reused your existing short link");
    else toast.success("Created short link");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit link button" : "Add link button"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the visible label. The destination stays linked to the same short URL."
              : "Enter a destination URL — we'll create or reuse a short link automatically."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="lb-url">Destination URL</Label>
            <Input
              id="lb-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/my-page"
              disabled={!canEditUrl || busy}
              autoFocus={!editing}
            />
            {editing && (
              <p className="text-xs text-muted-foreground">
                To change the destination, delete this block and add a new one.
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lb-label">Label (optional)</Label>
            <Input
              id="lb-label"
              value={label}
              onChange={(e) => setLabel(e.target.value.slice(0, LABEL_MAX))}
              placeholder="Overrides the link's title"
              maxLength={LABEL_MAX}
              disabled={busy}
              autoFocus={editing}
            />
          </div>

          {/* Inline preview */}
          {host && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Hover preview</Label>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  {detecting ? (
                    <><Loader2 className="h-3 w-3 animate-spin" /> Detecting brand color…</>
                  ) : brandColor ? (
                    <>
                      <span
                        aria-hidden
                        className="h-3 w-3 rounded-full border border-border/60"
                        style={{ background: brandColor }}
                      />
                      <span className="font-mono">{brandColor.toUpperCase()}</span>
                    </>
                  ) : (
                    <span className="italic">No brand color detected</span>
                  )}
                </div>
              </div>
              <div
                className="rounded-md border border-border/60 p-3"
                style={{ background: backgroundColor }}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  className={`flex w-full items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground ${hoverClass}`}
                  style={hoverStyle}
                >
                  {favicon && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={favicon} alt="" className="h-4 w-4 rounded-sm" />
                  )}
                  <span className="truncate">{previewLabel}</span>
                </button>
                <p className="mt-1.5 text-[10px] text-muted-foreground">
                  Hover the button to preview the{" "}
                  {brandHoverStyle === "none"
                    ? "(no hover effect)"
                    : brandHoverStyle === "element_color"
                      ? "Element Color"
                      : "Background Fill"}{" "}
                  style.
                </p>
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TextBlockDialog({
  open,
  kind,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kind: "heading" | "paragraph";
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const [text, setText] = useState(((block?.config as TextBlockConfig)?.text ?? "") as string);
  const max = kind === "heading" ? HEADING_MAX : PARAGRAPH_MAX;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (editing && block) {
      onSubmit({ ...block, config: { text: t } });
      return;
    }
    onSubmit({
      id: tempId(),
      type: kind,
      config: { text: t },
      display_order: 0,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? `Edit ${kind}` : `Add ${kind}`}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="tb-text">{kind === "heading" ? "Heading text" : "Paragraph text"}</Label>
            {kind === "heading" ? (
              <Input
                id="tb-text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, max))}
                maxLength={max}
                autoFocus
              />
            ) : (
              <Textarea
                id="tb-text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, max))}
                rows={4}
                maxLength={max}
                autoFocus
              />
            )}
            <p className="text-xs text-muted-foreground text-right">{text.length}/{max}</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!text.trim()}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded border border-border/60 bg-transparent"
          aria-label={label}
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" maxLength={9} />
      </div>
    </div>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border/40 px-3 py-2">
      <span className="text-sm">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function BackgroundImageField({
  value,
  onChange,
  onUploadFile,
  uploading,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  onUploadFile: (f: File) => void | Promise<void>;
  uploading: boolean;
}) {
  const [mode, setMode] = useState<"upload" | "url">(value && /^https?:\/\//i.test(value) ? "url" : "upload");
  const [urlDraft, setUrlDraft] = useState<string>(value ?? "");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function applyUrl() {
    setUrlError(null);
    const url = urlDraft.trim();
    if (!url) { onChange(null); return; }
    if (!/^https?:\/\//i.test(url)) {
      setUrlError("URL must start with http:// or https://");
      return;
    }
    setChecking(true);
    try {
      // Basic HEAD probe — best-effort; some hosts block HEAD/CORS, so fall back to accepting the URL.
      try {
        const res = await fetch(url, { method: "HEAD", mode: "cors" });
        if (res.ok) {
          const ct = res.headers.get("content-type") || "";
          if (ct && !ct.startsWith("image/")) {
            setUrlError("That URL doesn't point to an image.");
            setChecking(false);
            return;
          }
        }
      } catch {
        // Ignore network/CORS errors — accept URL, image tag will handle failures.
      }
      onChange(url);
      toast.success("Background URL set — remember to save");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Background image</Label>
        <div className="inline-flex rounded-md border border-border/60 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`rounded px-2 py-1 transition ${mode === "upload" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setMode("url")}
            className={`rounded px-2 py-1 transition ${mode === "url" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Paste URL
          </button>
        </div>
      </div>

      {mode === "upload" ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void onUploadFile(f); e.target.value = ""; }}
            />
            <Button asChild type="button" variant="outline" size="sm" disabled={uploading}>
              <span>{uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Upload image</span>
            </Button>
          </label>
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              <X className="mr-1.5 h-4 w-4" /> Remove
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="url"
              inputMode="url"
              placeholder="https://example.com/image.jpg"
              value={urlDraft}
              onChange={(e) => { setUrlDraft(e.target.value); setUrlError(null); }}
              className="min-w-0 flex-1"
            />
            <Button type="button" variant="outline" size="sm" onClick={() => void applyUrl()} disabled={checking}>
              {checking && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Apply
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(null); setUrlDraft(""); }}>
                <X className="mr-1.5 h-4 w-4" /> Remove
              </Button>
            )}
          </div>
          {urlError && <p className="text-xs text-destructive">{urlError}</p>}
        </div>
      )}

      {value && (
        <div className="mt-2 h-24 w-full rounded-md border border-border/60 bg-cover bg-center" style={{ backgroundImage: `url(${value})` }} />
      )}
      <p className="text-xs text-muted-foreground">
        {mode === "upload" ? "JPG, PNG or WebP, up to 5MB." : "Paste a direct link to a JPG, PNG or WebP image."}
      </p>
    </div>
  );
}

const MAX_GALLERY_IMAGES = 10;
const MAX_GALLERY_BYTES = 5 * 1024 * 1024;
const ADDRESS_MAX = 200;
const CUSTOM_ICON_MAX = 40;

function SocialLinkDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initialCfg = (block?.config as SocialLinkConfig | undefined) ?? undefined;
  const [platform, setPlatform] = useState<SocialPlatform | null>(initialCfg?.platform ?? null);
  const [url, setUrl] = useState(initialCfg?.url ?? "");
  const [customLabel, setCustomLabel] = useState(initialCfg?.custom_icon_label ?? "");
  const [error, setError] = useState<string | null>(null);

  const meta = platform ? socialPlatformMeta(platform) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!platform) { setError("Pick a platform first."); return; }
    const trimmedUrl = url.trim();
    if (!trimmedUrl) { setError("Enter a URL or address."); return; }
    if (platform === "email") {
      const bare = trimmedUrl.replace(/^mailto:/i, "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bare)) { setError("Enter a valid email address."); return; }
    } else if (platform === "whatsapp") {
      const digits = trimmedUrl.replace(/[^\d]/g, "");
      if (!/^https?:\/\//i.test(trimmedUrl) && digits.length < 6) { setError("Enter a phone number with country code, or a wa.me link."); return; }
    }
    const cfg: SocialLinkConfig = {
      platform,
      url: trimmedUrl,
      custom_icon_label: platform === "custom" ? (customLabel.trim() || null) : null,
    };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({
      id: tempId(),
      type: "social_link",
      config: cfg,
      display_order: 0,
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit social link" : "Add social link"}</DialogTitle>
          <DialogDescription>
            Pick a platform, then enter the URL or address. Social icons render as a single row on your bio page.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Platform</Label>
            <div className="grid grid-cols-5 gap-2">
              {SOCIAL_PLATFORMS.map((p) => {
                const Icon = p.icon;
                const active = platform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPlatform(p.id)}
                    aria-label={p.label}
                    title={p.label}
                    className={`flex h-12 items-center justify-center rounded-md border-2 transition ${
                      active ? "border-primary bg-primary/10" : "border-border/60 hover:border-border"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          {platform === "custom" && (
            <div className="space-y-1.5">
              <Label htmlFor="sl-custom-label">Icon label</Label>
              <Input
                id="sl-custom-label"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value.slice(0, CUSTOM_ICON_MAX))}
                placeholder="e.g. My website"
                maxLength={CUSTOM_ICON_MAX}
              />
            </div>
          )}

          {meta && (
            <div className="space-y-1.5">
              <Label htmlFor="sl-url">{meta.inputLabel}</Label>
              <Input
                id="sl-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={meta.urlPlaceholder}
                inputMode={platform === "email" ? "email" : platform === "whatsapp" ? "tel" : "url"}
              />
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!platform || !url.trim()}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ImageGalleryDialog({
  open,
  block,
  bioPageId,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  bioPageId: string;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const { user } = useAuth();
  const editing = !!block;
  const initial = ((block?.config as ImageGalleryConfig | undefined)?.image_urls ?? []).filter(
    (u) => typeof u === "string" && u.trim().length > 0,
  );
  const [urls, setUrls] = useState<string[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files || !user) return;
    const slots = MAX_GALLERY_IMAGES - urls.length;
    if (slots <= 0) {
      toast.error(`Maximum ${MAX_GALLERY_IMAGES} images per gallery.`);
      return;
    }
    const arr = Array.from(files).slice(0, slots);
    setUploading(true);
    const added: string[] = [];
    for (const file of arr) {
      if (file.size > MAX_GALLERY_BYTES) { toast.error(`${file.name}: too large (max 5MB)`); continue; }
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { toast.error(`${file.name}: use jpg, png, webp or gif`); continue; }
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${user.id}/gallery-${bioPageId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("bio-backgrounds").upload(path, file, { upsert: true });
      if (error) { toast.error(error.message || `Failed to upload ${file.name}`); continue; }
      const { data } = supabase.storage.from("bio-backgrounds").getPublicUrl(path);
      added.push(data.publicUrl);
    }
    setUrls((prev) => [...prev, ...added]);
    setUploading(false);
  }

  function removeAt(i: number) {
    setUrls((prev) => prev.filter((_, idx) => idx !== i));
  }
  function onImgDragStart(i: number) { setDragIdx(i); }
  function onImgDragOver(e: React.DragEvent, i: number) {
    e.preventDefault();
    if (dragIdx === null || dragIdx === i) return;
    setUrls((prev) => {
      const next = [...prev];
      const [m] = next.splice(dragIdx, 1);
      next.splice(i, 0, m);
      return next;
    });
    setDragIdx(i);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (urls.length === 0) { toast.error("Add at least one image."); return; }
    const cfg: ImageGalleryConfig = { image_urls: urls };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "image_gallery", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit image gallery" : "Add image gallery"}</DialogTitle>
          <DialogDescription>
            Upload up to {MAX_GALLERY_IMAGES} images. Drag thumbnails to reorder.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-2">
            <label className="inline-flex">
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }}
              />
              <Button asChild type="button" variant="outline" size="sm" disabled={uploading || urls.length >= MAX_GALLERY_IMAGES}>
                <span>
                  {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  Upload images
                </span>
              </Button>
            </label>
            <span className="text-xs text-muted-foreground">
              {urls.length}/{MAX_GALLERY_IMAGES}
            </span>
          </div>
          {urls.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {urls.map((u, i) => (
                <div
                  key={`${u}-${i}`}
                  draggable
                  onDragStart={() => onImgDragStart(i)}
                  onDragOver={(e) => onImgDragOver(e, i)}
                  onDragEnd={() => setDragIdx(null)}
                  className={`relative aspect-square overflow-hidden rounded-md border border-border/60 bg-muted ${dragIdx === i ? "opacity-60" : ""}`}
                >
                  <img src={u} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeAt(i)}
                    aria-label="Remove image"
                    className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">JPG, PNG, WebP or GIF, up to 5MB each.</p>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={urls.length === 0 || uploading}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MapAddressDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initial = (block?.config as MapAddressConfig | undefined) ?? undefined;
  const [address, setAddress] = useState(initial?.address ?? "");
  const [label, setLabel] = useState(initial?.label ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = address.trim();
    if (!a) return;
    const cfg: MapAddressConfig = { address: a, label: label.trim() || null };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "map_address", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit map address" : "Add map address"}</DialogTitle>
          <DialogDescription>
            Embeds a Google Map for the given address — no API key required.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ma-address">Address</Label>
            <Input
              id="ma-address"
              value={address}
              onChange={(e) => setAddress(e.target.value.slice(0, ADDRESS_MAX))}
              placeholder="123 Main St, Dhaka, Bangladesh"
              maxLength={ADDRESS_MAX}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ma-label">Label (optional)</Label>
            <Input
              id="ma-label"
              value={label}
              onChange={(e) => setLabel(e.target.value.slice(0, LABEL_MAX))}
              placeholder="e.g. Visit our office"
              maxLength={LABEL_MAX}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!address.trim()}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMBED_HTML_MAX = 20000;
const DONATION_BUTTON_LABEL_MAX = 80;

function EmbedCodeDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initial = (block?.config as EmbedCodeConfig | undefined) ?? undefined;
  const [html, setHtml] = useState(initial?.html ?? "");
  const [heightStr, setHeightStr] = useState(
    typeof initial?.height === "number" ? String(initial.height) : String(EMBED_DEFAULT_HEIGHT),
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = html.trim();
    if (!trimmed) return;
    const parsed = parseInt(heightStr, 10);
    const height = Number.isFinite(parsed)
      ? Math.max(EMBED_MIN_HEIGHT, Math.min(EMBED_MAX_HEIGHT, parsed))
      : EMBED_DEFAULT_HEIGHT;
    const cfg: EmbedCodeConfig = { html: trimmed, height };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "embed_code", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit embed code" : "Add embed code"}</DialogTitle>
          <DialogDescription>
            Paste any embed code (iframe, script widget, etc.). This will render in an isolated sandbox for security.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ec-html">Embed code</Label>
            <Textarea
              id="ec-html"
              value={html}
              onChange={(e) => setHtml(e.target.value.slice(0, EMBED_HTML_MAX))}
              placeholder={`<iframe src="https://www.youtube.com/embed/..." ...></iframe>`}
              rows={8}
              className="font-mono text-xs"
              maxLength={EMBED_HTML_MAX}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              {html.length}/{EMBED_HTML_MAX} · Only paste embed code from sources you trust.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ec-height">Height (px, optional)</Label>
            <Input
              id="ec-height"
              type="number"
              inputMode="numeric"
              min={EMBED_MIN_HEIGHT}
              max={EMBED_MAX_HEIGHT}
              value={heightStr}
              onChange={(e) => setHeightStr(e.target.value)}
              placeholder={String(EMBED_DEFAULT_HEIGHT)}
            />
            <p className="text-xs text-muted-foreground">
              Between {EMBED_MIN_HEIGHT} and {EMBED_MAX_HEIGHT} pixels. Default {EMBED_DEFAULT_HEIGHT}.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!html.trim()}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DonationDialog({
  open,
  kind,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kind: "kofi_donation" | "paypal_donation";
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const isKofi = kind === "kofi_donation";
  const initial = block?.config as KofiDonationConfig | PaypalDonationConfig | undefined;
  const initialHandle = initial
    ? isKofi
      ? (initial as KofiDonationConfig).kofi_username
      : (initial as PaypalDonationConfig).paypal_username
    : "";
  const [handle, setHandle] = useState(initialHandle ?? "");
  const [label, setLabel] = useState(initial?.button_label ?? "");
  const [error, setError] = useState<string | null>(null);

  const cleaned = normalizeDonationHandle(handle);
  const preview = isKofi
    ? `https://ko-fi.com/${cleaned || "username"}`
    : `https://paypal.me/${cleaned || "username"}`;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidDonationHandle(cleaned)) {
      setError("Enter a valid username (letters, numbers, dashes, dots or underscores).");
      return;
    }
    const trimmedLabel = label.trim().slice(0, DONATION_BUTTON_LABEL_MAX);
    const cfg: KofiDonationConfig | PaypalDonationConfig = isKofi
      ? { kofi_username: cleaned, button_label: trimmedLabel || null }
      : { paypal_username: cleaned, button_label: trimmedLabel || null };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: kind, config: cfg, display_order: 0 });
  }

  const helperText = isKofi
    ? "Your Ko-fi page URL is ko-fi.com/[username]"
    : "Your link will be paypal.me/[username]";
  const inputLabel = isKofi ? "Ko-fi username" : "PayPal.me username";
  const defaultLabel = isKofi ? KOFI_DEFAULT_LABEL : PAYPAL_DEFAULT_LABEL;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? `Edit ${isKofi ? "Ko-fi" : "PayPal"} donation` : `Add ${isKofi ? "Ko-fi" : "PayPal"} donation`}
          </DialogTitle>
          <DialogDescription>{helperText}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="dn-handle">{inputLabel}</Label>
            <Input
              id="dn-handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value.slice(0, 80))}
              placeholder="yourname"
              autoFocus
            />
            <p className="text-xs text-muted-foreground break-all">
              Link: <span className="font-medium text-foreground">{preview}</span>
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dn-label">Button label (optional)</Label>
            <Input
              id="dn-label"
              value={label}
              onChange={(e) => setLabel(e.target.value.slice(0, DONATION_BUTTON_LABEL_MAX))}
              placeholder={defaultLabel}
              maxLength={DONATION_BUTTON_LABEL_MAX}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!cleaned}>
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}


function EmailCaptureDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initial = (block?.config as EmailCaptureConfig | undefined) ?? undefined;
  const [heading, setHeading] = useState(initial?.heading ?? "");
  const [buttonLabel, setButtonLabel] = useState(initial?.button_label ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const cfg: EmailCaptureConfig = {
      heading: heading.trim() || null,
      button_label: buttonLabel.trim() || null,
    };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "email_capture", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit email capture" : "Add email capture"}</DialogTitle>
          <DialogDescription>
            Collect visitor emails on your bio page. View them in the Subscribers section below.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ec-heading">Heading (optional)</Label>
            <Input
              id="ec-heading"
              value={heading}
              onChange={(e) => setHeading(e.target.value.slice(0, 120))}
              placeholder={EMAIL_CAPTURE_DEFAULT_HEADING}
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ec-btn">Button label (optional)</Label>
            <Input
              id="ec-btn"
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value.slice(0, 40))}
              placeholder={EMAIL_CAPTURE_DEFAULT_BUTTON}
              maxLength={40}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">{editing ? "Save" : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RssFeedDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initial = (block?.config as RssFeedConfig | undefined) ?? undefined;
  const [feedUrl, setFeedUrl] = useState(initial?.feed_url ?? "");
  const [heading, setHeading] = useState(initial?.heading ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const url = feedUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError("Enter a valid feed URL starting with http:// or https://");
      return;
    }
    const cfg: RssFeedConfig = { feed_url: url, heading: heading.trim() || null };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "rss_feed", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit RSS feed" : "Add RSS feed"}</DialogTitle>
          <DialogDescription>
            The latest 10 items from any RSS or Atom feed URL.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rss-url">Feed URL</Label>
            <Input
              id="rss-url"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder="https://example.com/feed.xml"
              inputMode="url"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rss-heading">Heading (optional)</Label>
            <Input
              id="rss-heading"
              value={heading}
              onChange={(e) => setHeading(e.target.value.slice(0, 120))}
              placeholder="Latest posts"
              maxLength={120}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!feedUrl.trim()}>{editing ? "Save" : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function YoutubeVideosDialog({
  open,
  block,
  onClose,
  onSubmit,
}: {
  open: boolean;
  block: EditorBlock | null;
  onClose: () => void;
  onSubmit: (b: EditorBlock) => void;
}) {
  const editing = !!block;
  const initial = (block?.config as YoutubeVideosConfig | undefined) ?? undefined;
  const [channel, setChannel] = useState(initial?.channel_id_or_handle ?? "");
  const [heading, setHeading] = useState(initial?.heading ?? "");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = channel.trim();
    if (!c) return;
    const cfg: YoutubeVideosConfig = { channel_id_or_handle: c, heading: heading.trim() || null };
    if (editing && block) {
      onSubmit({ ...block, config: cfg });
      return;
    }
    onSubmit({ id: tempId(), type: "youtube_videos", config: cfg, display_order: 0 });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit YouTube videos" : "Add YouTube videos"}</DialogTitle>
          <DialogDescription>
            Shows the latest 6 videos from a YouTube channel. Requires the YOUTUBE_DATA_API_KEY secret to be configured.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="yt-channel">Channel ID or @handle</Label>
            <Input
              id="yt-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value.slice(0, 120))}
              placeholder="@mkbhd  or  UCBJycsmduvYEL83R_U4JriQ"
              maxLength={120}
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Paste the channel's @handle (from the URL) or the raw channel ID (starts with UC).
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-heading">Heading (optional)</Label>
            <Input
              id="yt-heading"
              value={heading}
              onChange={(e) => setHeading(e.target.value.slice(0, 120))}
              placeholder="Latest videos"
              maxLength={120}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!channel.trim()}>{editing ? "Save" : "Add"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
