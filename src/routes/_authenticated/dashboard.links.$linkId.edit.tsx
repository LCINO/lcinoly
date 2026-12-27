import { createFileRoute, useNavigate, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Link2, Loader2, Lock, Target } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useUncategorizedLabel } from "@/hooks/use-uncategorized-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/TagInput";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DomainSelect } from "@/components/DomainSelect";
import { UtmSection } from "@/components/UtmSection";
import { OgSection } from "@/components/OgSection";
import { ConversionSnippetDialog } from "@/components/ConversionSnippetDialog";
import { RedirectRulesEditor } from "@/components/RedirectRulesSection";
import {
  RedirectTypeSelect,
  activeInterstitialFeatures,
  type RedirectType,
} from "@/components/RedirectTypeSelect";
import { CloakingSection, defaultCloakingConfig, type CloakingConfig } from "@/components/CloakingSection";
import type { LinkRedirectRuleDraft } from "@/lib/redirect-rules";
import { hasAnyUtm } from "@/lib/utm";
import { hasAnyOg, parseOverrides, serializeOverrides, type OgOverrides } from "@/lib/og";
import { normalizeAlias, validateAlias } from "@/lib/short-code";
import { validateFbPixelId, validateGaMeasurementId } from "@/lib/retargeting";


const NO_FOLDER = "__none__";
type LinkFolder = { id: string; name: string };

const LINK_SELECT_COLS =
  "id, short_code, original_url, title, is_active, click_count, created_at, favicon_url, expires_at, starts_at, tags, password_hash, backup_url_1, backup_url_2, fb_pixel_id, google_ads_id, ga_measurement_id, domain_id, track_conversions, folder_id, utm_source, utm_medium, utm_campaign, utm_term, utm_content, og_title, og_description, og_image_url, og_platform_overrides, cloaking_enabled, cta_banner_enabled, cta_banner_logo_url, cta_banner_text, cta_banner_redirect_url, cta_banner_bg_color, cta_banner_text_color, cta_banner_position, redirect_type";

const urlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048, "URL is too long")
  .regex(/^https?:\/\/.+/i, "URL must start with http:// or https://")
  .refine((v) => {
    try {
      new URL(v);
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid URL");

const titleSchema = z.string().trim().max(200, "Title is too long");

type LinkRow = {
  id: string;
  short_code: string;
  original_url: string;
  title: string | null;
  is_active: boolean;
  click_count: number;
  created_at: string;
  favicon_url: string | null;
  expires_at: string | null;
  starts_at: string | null;
  tags: string[];
  password_hash: string | null;
  backup_url_1: string | null;
  backup_url_2: string | null;
  fb_pixel_id: string | null;
  google_ads_id: string | null;
  ga_measurement_id: string | null;
  domain_id: string | null;
  track_conversions: boolean | null;
  folder_id: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  og_platform_overrides: unknown;
};

export const Route = createFileRoute("/_authenticated/dashboard/links/$linkId/edit")({
  head: () => ({ meta: [{ title: "Edit Link — Lcinoly" }] }),
  component: EditLinkPage,
});

function toLocalDatetime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EditLinkPage() {
  const { linkId } = Route.useParams();
  const { user } = useAuth();
  const { label: uncategorizedLabel } = useUncategorizedLabel("links");
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [row, setRow] = useState<LinkRow | null>(null);
  const [folders, setFolders] = useState<LinkFolder[]>([]);

  const [originalUrl, setOriginalUrl] = useState("");
  const [title, setTitle] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [pwMode, setPwMode] = useState<"keep" | "set" | "remove" | "new">("new");
  const [password, setPassword] = useState("");
  const [backupUrl1, setBackupUrl1] = useState("");
  const [backupUrl2, setBackupUrl2] = useState("");
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [fbPixelId, setFbPixelId] = useState("");
  const [gaMeasurementId, setGaMeasurementId] = useState("");
  const [pixelsOpen, setPixelsOpen] = useState(false);
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [utmTerm, setUtmTerm] = useState("");
  const [utmContent, setUtmContent] = useState("");
  const [utmOpen, setUtmOpen] = useState(false);
  const [ogOpen, setOgOpen] = useState(false);
  const [ogTitle, setOgTitle] = useState("");
  const [ogDescription, setOgDescription] = useState("");
  const [ogImageUrl, setOgImageUrl] = useState("");
  const [ogOverrides, setOgOverrides] = useState<OgOverrides>({});
  const [expiresAt, setExpiresAt] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [domainId, setDomainId] = useState<string | null>(null);
  const [folderId, setFolderId] = useState<string>(NO_FOLDER);
  const [trackConversions, setTrackConversions] = useState(false);
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [rules, setRules] = useState<LinkRedirectRuleDraft[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [cloakOpen, setCloakOpen] = useState(false);
  const [redirectType, setRedirectType] = useState<RedirectType>("302");
  const [cloakCfg, setCloakCfg] = useState<CloakingConfig>(defaultCloakingConfig);
  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState<{
    url?: string;
    title?: string;
    code?: string;
    password?: string;
    backup1?: string;
    backup2?: string;
    expires?: string;
    starts?: string;
    fbPixel?: string;
    gaMeasurement?: string;
  }>({});

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: linkData, error: linkErr }, { data: fs }, { data: ruleRows }] = await Promise.all([
        supabase
          .from("links")
          .select(LINK_SELECT_COLS)
          .eq("id", linkId)
          .eq("user_id", user.id)
          .maybeSingle(),
        (supabase as any)
          .from("link_folders")
          .select("id, name")
          .eq("user_id", user.id)
          .order("name", { ascending: true }),
        (supabase as any)
          .from("link_redirect_rules")
          .select("id, target_country, target_os, target_browser, redirect_url, created_at")
          .eq("link_id", linkId)
          .order("created_at", { ascending: true }),
      ]);

      if (cancelled) return;
      if (linkErr || !linkData) {
        toast.error("Link not found");
        navigate({ to: "/dashboard/links" });
        return;
      }
      const r = linkData as unknown as LinkRow;
      setRow(r);
      setFolders((fs ?? []) as LinkFolder[]);
      setOriginalUrl(r.original_url);
      setTitle(r.title ?? "");
      setShortCode(r.short_code);
      setTags(r.tags ?? []);
      setPwMode(r.password_hash ? "keep" : "new");
      setPassword("");
      setBackupUrl1(r.backup_url_1 ?? "");
      setBackupUrl2(r.backup_url_2 ?? "");
      setFbPixelId(r.fb_pixel_id ?? "");
      setGaMeasurementId(r.ga_measurement_id ?? "");
      setUtmSource(r.utm_source ?? "");
      setUtmMedium(r.utm_medium ?? "");
      setUtmCampaign(r.utm_campaign ?? "");
      setUtmTerm(r.utm_term ?? "");
      setUtmContent(r.utm_content ?? "");
      setUtmOpen(hasAnyUtm(r));
      setOgTitle(r.og_title ?? "");
      setOgDescription(r.og_description ?? "");
      setOgImageUrl(r.og_image_url ?? "");
      setOgOverrides(parseOverrides(r.og_platform_overrides));
      setOgOpen(hasAnyOg(r));
      setExpiresAt(r.expires_at ? toLocalDatetime(r.expires_at) : "");
      setStartsAt(r.starts_at ? toLocalDatetime(r.starts_at) : "");
      setDomainId(r.domain_id ?? null);
      setFolderId(r.folder_id ?? NO_FOLDER);
      setTrackConversions(r.track_conversions ?? false);
      setRedirectType(
        (r as unknown as { redirect_type?: string }).redirect_type === "301" ? "301" : "302",
      );
      setRules(
        ((ruleRows ?? []) as Array<LinkRedirectRuleDraft & { id: string }>).map((rr) => ({
          id: rr.id,
          target_country: rr.target_country,
          target_os: rr.target_os,
          target_browser: rr.target_browser,
          redirect_url: rr.redirect_url,
        })),
      );
      const rr = r as unknown as Record<string, unknown>;
      // Open the sections this link already uses; the rest stay folded.
      setBackupsOpen(!!(r.backup_url_1 || r.backup_url_2));
      setPixelsOpen(!!(r.fb_pixel_id || r.ga_measurement_id));
      setRulesOpen(!!rr.has_redirect_rules);
      setCloakOpen(!!rr.cloaking_enabled);
      setCloakCfg({
        cloaking_enabled: !!rr.cloaking_enabled,
        cta_banner_enabled: !!rr.cta_banner_enabled,
        cta_banner_logo_url: (rr.cta_banner_logo_url as string | null) ?? null,
        cta_banner_text: (rr.cta_banner_text as string | null) ?? null,
        cta_banner_redirect_url: (rr.cta_banner_redirect_url as string | null) ?? null,
        cta_banner_bg_color: (rr.cta_banner_bg_color as string | null) ?? defaultCloakingConfig.cta_banner_bg_color,
        cta_banner_text_color: (rr.cta_banner_text_color as string | null) ?? defaultCloakingConfig.cta_banner_text_color,
        cta_banner_position: ((rr.cta_banner_position as CloakingConfig["cta_banner_position"]) ?? defaultCloakingConfig.cta_banner_position),
      });
      setLoading(false);

    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, linkId, navigate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !row) return;

    const next: typeof errors = {};
    const parsedUrl = urlSchema.safeParse(originalUrl);
    if (!parsedUrl.success) next.url = parsedUrl.error.issues[0].message;
    const parsedTitle = titleSchema.safeParse(title);
    if (!parsedTitle.success) next.title = parsedTitle.error.issues[0].message;
    const parsedCode = validateAlias(shortCode);
    if (!parsedCode.ok) next.code = parsedCode.error;
    let backup1: string | null = null;
    let backup2: string | null = null;
    if (backupUrl1.trim().length > 0) {
      const p = urlSchema.safeParse(backupUrl1);
      if (!p.success) next.backup1 = p.error.issues[0].message;
      else backup1 = p.data;
    }
    if (backupUrl2.trim().length > 0) {
      const p = urlSchema.safeParse(backupUrl2);
      if (!p.success) next.backup2 = p.error.issues[0].message;
      else backup2 = p.data;
    }
    let expiresIso: string | null = null;
    if (expiresAt.trim().length > 0) {
      const d = new Date(expiresAt);
      if (Number.isNaN(d.getTime())) next.expires = "Enter a valid expiry date/time.";
      else if (d.getTime() <= Date.now()) next.expires = "Expiry must be in the future.";
      else expiresIso = d.toISOString();
    }
    let startsIso: string | null = null;
    if (startsAt.trim().length > 0) {
      const d = new Date(startsAt);
      if (Number.isNaN(d.getTime())) next.starts = "Enter a valid start date/time.";
      else if (expiresIso && d.getTime() >= new Date(expiresIso).getTime()) {
        next.starts = "Start date must be before the expiry date.";
      } else startsIso = d.toISOString();
    }
    const fbCheck = validateFbPixelId(fbPixelId);
    if (!fbCheck.ok) next.fbPixel = fbCheck.error;
    const gaCheck = validateGaMeasurementId(gaMeasurementId);
    if (!gaCheck.ok) next.gaMeasurement = gaCheck.error;

    if (Object.keys(next).length > 0) {
      if (next.backup1 || next.backup2) setBackupsOpen(true);
      if (next.fbPixel || next.gaMeasurement) setPixelsOpen(true);
      setErrors(next);
      return;
    }
    if (!parsedUrl.success || !parsedTitle.success || !parsedCode.ok) return;

    setSaving(true);

    const codeChanged = parsedCode.value !== normalizeAlias(row.short_code);
    const domainChanged = (row.domain_id ?? null) !== domainId;

    if (codeChanged || domainChanged) {
      const { data: available, error: checkErr } = await supabase.rpc(
        "is_short_code_available",
        {
          _code: parsedCode.value,
          _exclude_link_id: row.id,
          _domain_id: domainId ?? undefined,
        },
      );
      if (checkErr) {
        setSaving(false);
        toast.error("Could not verify alias availability");
        return;
      }
      if (available === false) {
        setSaving(false);
        setErrors({ code: "This alias is already in use, please choose another." });
        return;
      }
    }

    let passwordPayload: { password_hash?: string | null } = {};
    if (pwMode === "remove") {
      passwordPayload = { password_hash: null };
    } else if (pwMode === "set") {
      if (password.length < 4) {
        setSaving(false);
        setErrors({ password: "Password must be at least 4 characters" });
        return;
      }
      const { data: hashed, error: hashErr } = await supabase.rpc("hash_link_password", {
        _password: password,
      });
      if (hashErr || !hashed) {
        setSaving(false);
        setErrors({ password: hashErr?.message ?? "Could not hash password" });
        return;
      }
      passwordPayload = { password_hash: hashed as string };
    }

    const { error } = await supabase
      .from("links")
      .update({
        original_url: parsedUrl.data,
        title: parsedTitle.data.length > 0 ? parsedTitle.data : null,
        short_code: parsedCode.value,
        custom_alias: codeChanged ? true : undefined,
        tags,
        backup_url_1: backup1,
        backup_url_2: backup2,
        fb_pixel_id: fbCheck.ok ? fbCheck.value : null,
        ga_measurement_id: gaCheck.ok ? gaCheck.value : null,
        expires_at: expiresIso,
        starts_at: startsIso,
        domain_id: domainId,
        folder_id: folderId === NO_FOLDER ? null : folderId,
        track_conversions: trackConversions,
        redirect_type: redirectType,
        utm_source: utmSource.trim() || null,
        utm_medium: utmMedium.trim() || null,
        utm_campaign: utmCampaign.trim() || null,
        utm_term: utmTerm.trim() || null,
        utm_content: utmContent.trim() || null,
        og_title: ogTitle.trim() || null,
        og_description: ogDescription.trim() || null,
        og_image_url: ogImageUrl.trim() || null,
        og_platform_overrides: serializeOverrides(ogOverrides),
        cloaking_enabled: cloakCfg.cloaking_enabled,
        cta_banner_enabled: cloakCfg.cloaking_enabled && cloakCfg.cta_banner_enabled,
        cta_banner_logo_url: cloakCfg.cta_banner_logo_url,
        cta_banner_text: cloakCfg.cta_banner_text,
        cta_banner_redirect_url: cloakCfg.cta_banner_redirect_url,
        cta_banner_bg_color: cloakCfg.cta_banner_bg_color,
        cta_banner_text_color: cloakCfg.cta_banner_text_color,
        cta_banner_position: cloakCfg.cta_banner_position,
        ...passwordPayload,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", row.id);

    if (error) {
      setSaving(false);
      if ((error as any).code === "23505") {
        setErrors({ code: "This alias is already in use, please choose another." });
      } else {
        toast.error(error.message ?? "Failed to save changes");
      }
      return;
    }

    // Persist the current set of redirect rules for this link. Simplest safe
    // strategy: delete all existing rows for this link_id, then insert the
    // current list. RLS scopes both ops to the link's owner.
    const { error: delErr } = await (supabase as any)
      .from("link_redirect_rules")
      .delete()
      .eq("link_id", row.id);
    if (delErr) {
      setSaving(false);
      toast.error(delErr.message ?? "Failed to save redirect rules");
      return;
    }
    if (rules.length > 0) {
      const { error: insErr } = await (supabase as any)
        .from("link_redirect_rules")
        .insert(
          rules.map((r) => ({
            link_id: row.id,
            target_country: r.target_country,
            target_os: r.target_os,
            target_browser: r.target_browser,
            redirect_url: r.redirect_url,
          })),
        );
      if (insErr) {
        setSaving(false);
        toast.error(insErr.message ?? "Failed to save redirect rules");
        return;
      }
    }

    setSaving(false);
    toast.success("Link updated");
    navigate({ to: "/dashboard/links" });
  };


  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8 space-y-8">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">Edit link</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Update your short link details.
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild>
          <RouterLink to="/dashboard/links">
            <ArrowLeft className="h-4 w-4" />
            Back
          </RouterLink>
        </Button>
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Short link details</CardTitle>
          <CardDescription>Change any of the fields and save.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading || !row ? (
            <div className="space-y-4">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-3/4" />
              <Skeleton className="h-11 w-1/2" />
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="edit-url">Original URL</Label>
                <Input
                  id="edit-url"
                  type="url"
                  value={originalUrl}
                  onChange={(e) => setOriginalUrl(e.target.value)}
                  aria-invalid={!!errors.url}
                  className="h-11 rounded-lg"
                />
                {errors.url && <p className="text-sm text-destructive">{errors.url}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-title">Title (optional)</Label>
                <Input
                  id="edit-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-invalid={!!errors.title}
                  className="h-11 rounded-lg"
                  placeholder="e.g. Summer campaign landing"
                />
                {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-code">Short code</Label>
                <Input
                  id="edit-code"
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  aria-invalid={!!errors.code}
                  className="h-11 rounded-lg"
                />
                {errors.code && <p className="text-sm text-destructive">{errors.code}</p>}
                <p className="text-xs text-muted-foreground">Letters, numbers, and hyphens only.</p>
              </div>

              <DomainSelect
                id="edit-domain"
                value={domainId}
                onChange={setDomainId}
                helperText="Which domain hosts this link. Changing this may free up the current alias for reuse."
              />

              <div className="space-y-2">
                <Label htmlFor="edit-folder">Folder</Label>
                <Select value={folderId} onValueChange={setFolderId}>
                  <SelectTrigger id="edit-folder" className="h-11 rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_FOLDER}>{uncategorizedLabel}</SelectItem>
                    {folders.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-starts">Starts at (optional)</Label>
                <Input
                  id="edit-starts"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  aria-invalid={!!errors.starts}
                  className="h-11 rounded-lg"
                />
                {errors.starts && <p className="text-sm text-destructive">{errors.starts}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-expires">Expires at (optional)</Label>
                <Input
                  id="edit-expires"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  aria-invalid={!!errors.expires}
                  className="h-11 rounded-lg"
                />
                {errors.expires && <p className="text-sm text-destructive">{errors.expires}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-tags">Tags</Label>
                <TagInput id="edit-tags" value={tags} onChange={setTags} placeholder="Add a tag and press Enter" />
              </div>

              <CollapsibleSection
                open={backupsOpen}
                setOpen={setBackupsOpen}
                icon={<Link2 className="h-4 w-4 text-muted-foreground" />}
                label="Backup URLs (optional)"
                count={[backupUrl1, backupUrl2].filter((v) => v.trim().length > 0).length}
              >
                <div className="space-y-2">
                  <Label htmlFor="edit-backup-1">Backup URL 1</Label>
                  <Input
                    id="edit-backup-1"
                    type="url"
                    value={backupUrl1}
                    onChange={(e) => setBackupUrl1(e.target.value)}
                    aria-invalid={!!errors.backup1}
                    placeholder="https://example.com/mirror"
                    className="h-11 rounded-lg"
                  />
                  {errors.backup1 && <p className="text-sm text-destructive">{errors.backup1}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-backup-2">Backup URL 2</Label>
                  <Input
                    id="edit-backup-2"
                    type="url"
                    value={backupUrl2}
                    onChange={(e) => setBackupUrl2(e.target.value)}
                    aria-invalid={!!errors.backup2}
                    placeholder="https://example.com/mirror-2"
                    className="h-11 rounded-lg"
                  />
                  {errors.backup2 && <p className="text-sm text-destructive">{errors.backup2}</p>}
                </div>
              </CollapsibleSection>

              <CollapsibleSection
                open={pixelsOpen}
                setOpen={setPixelsOpen}
                icon={<Target className="h-4 w-4 text-muted-foreground" />}
                label="Retargeting pixels (optional)"
                count={[fbPixelId, gaMeasurementId].filter((v) => v.trim().length > 0).length}
              >
                <div className="space-y-2">
                  <Label htmlFor="edit-fb-pixel">Facebook Pixel ID</Label>
                  <Input
                    id="edit-fb-pixel"
                    type="text"
                    inputMode="numeric"
                    placeholder="1234567890123456"
                    value={fbPixelId}
                    onChange={(e) => setFbPixelId(e.target.value)}
                    aria-invalid={!!errors.fbPixel}
                    className="h-11 rounded-lg"
                  />
                  {errors.fbPixel && <p className="text-sm text-destructive">{errors.fbPixel}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-ga-id">Google Analytics ID (GA4)</Label>
                  <Input
                    id="edit-ga-id"
                    type="text"
                    placeholder="G-XXXXXXXXXX"
                    value={gaMeasurementId}
                    onChange={(e) => setGaMeasurementId(e.target.value)}
                    aria-invalid={!!errors.gaMeasurement}
                    className="h-11 rounded-lg"
                  />
                  <p className="text-xs text-muted-foreground">Format: G-XXXXXXXXXX (GA4 Measurement ID).</p>
                  {errors.gaMeasurement && <p className="text-sm text-destructive">{errors.gaMeasurement}</p>}
                </div>
              </CollapsibleSection>

              <UtmSection
                open={utmOpen}
                setOpen={setUtmOpen}
                baseUrl={originalUrl}
                utm={{ utm_source: utmSource, utm_medium: utmMedium, utm_campaign: utmCampaign, utm_term: utmTerm, utm_content: utmContent }}
                set={{ setUtmSource, setUtmMedium, setUtmCampaign, setUtmTerm, setUtmContent }}
                idPrefix="edit-utm"
              />

              <OgSection
                open={ogOpen}
                setOpen={setOgOpen}
                destinationUrl={originalUrl}
                ogTitle={ogTitle}
                setOgTitle={setOgTitle}
                ogDescription={ogDescription}
                setOgDescription={setOgDescription}
                ogImageUrl={ogImageUrl}
                setOgImageUrl={setOgImageUrl}
                overrides={ogOverrides}
                setOverrides={setOgOverrides}
                idPrefix="edit-og"
              />

              <RedirectTypeSelect
                value={redirectType}
                onChange={setRedirectType}
                idPrefix="edit-redirect-type"
                inactiveFeatures={activeInterstitialFeatures({
                  password: pwMode === "keep" || pwMode === "set",
                  cloaking: cloakCfg.cloaking_enabled,
                  pixels: !!(fbPixelId.trim() || gaMeasurementId.trim()),
                  rules: rules.length > 0,
                })}
              />

              <RedirectRulesEditor
                open={rulesOpen}
                setOpen={setRulesOpen}
                rules={rules}
                onChange={setRules}
                idPrefix="edit-rules"
              />

              <CloakingSection
                open={cloakOpen}
                setOpen={setCloakOpen}
                value={cloakCfg}
                onChange={setCloakCfg}
                idPrefix="edit-cloak"
              />



              <div className="space-y-2 rounded-lg border border-border/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <Label className="cursor-pointer">Password protection</Label>
                  </div>
                  <Switch
                    checked={pwMode === "keep" || pwMode === "set"}
                    onCheckedChange={(v) => {
                      if (v) setPwMode(row?.password_hash ? "keep" : "set");
                      else {
                        setPwMode(row?.password_hash ? "remove" : "new");
                        setPassword("");
                      }
                      setErrors((e) => ({ ...e, password: undefined }));
                    }}
                  />
                </div>
                {(pwMode === "keep" || pwMode === "set") && (
                  <div className="space-y-1 pt-1">
                    {row?.password_hash && pwMode === "keep" && (
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={() => setPwMode("set")}
                      >
                        Change password
                      </button>
                    )}
                    {pwMode === "set" && (
                      <>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder={row?.password_hash ? "Enter new password" : "At least 4 characters"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          aria-invalid={!!errors.password}
                          className="h-10 rounded-lg"
                        />
                        {errors.password && (
                          <p className="text-sm text-destructive">{errors.password}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
                {pwMode === "remove" && (
                  <p className="text-xs text-muted-foreground">
                    Password protection will be removed when you save.
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-border/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="edit-track-conversions" className="cursor-pointer">
                      Track conversions
                    </Label>
                  </div>
                  <Switch
                    id="edit-track-conversions"
                    checked={trackConversions}
                    onCheckedChange={setTrackConversions}
                  />
                </div>
                {trackConversions && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs text-muted-foreground">
                      Appends a unique <code className="mx-0.5 rounded bg-muted px-1 py-0.5 text-[11px]">lc_cid</code>
                      parameter to your destination URL on every click.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSnippetOpen(true)}
                    >
                      Get tracking snippet
                    </Button>
                  </div>
                )}
              </div>

              <ConversionSnippetDialog open={snippetOpen} onOpenChange={setSnippetOpen} />

              <div className="flex items-center gap-2 pt-2">
                <Button type="submit" disabled={saving} className="h-11">
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save changes"
                  )}
                </Button>
                <Button type="button" variant="outline" asChild disabled={saving} className="h-11">
                  <RouterLink to="/dashboard/links">Cancel</RouterLink>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CollapsibleSection({
  open,
  setOpen,
  icon,
  label,
  count,
  children,
}: {
  open: boolean;
  setOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          {icon}
          <span className="text-sm font-medium">{label}</span>
          {count > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {count} set
            </span>
          )}
        </span>
        {open ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
      </button>
      {open && <div className="space-y-4 border-t border-border/60 px-4 py-4">{children}</div>}
    </div>
  );
}
