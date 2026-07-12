import { useEffect, useMemo, useState } from "react";
import { Link2, Loader2, GripVertical, Check, Palette, Upload, X, BarChart3, Eye } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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

const USERNAME_RE = /^[a-z0-9-]{3,30}$/;
const BIO_MAX = 160;
const NO_FOLDER = "__none__";
const MAX_BG_BYTES = 5 * 1024 * 1024;

type LinkRow = { id: string; title: string | null; short_code: string; original_url: string };
type BioLinkRow = { link_id: string; display_order: number };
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
};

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
};

export function BioPageCard({ bioPageId }: { bioPageId: string }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [state, setState] = useState<BioState>(DEFAULTS);
  const [initialUsername, setInitialUsername] = useState<string>("");
  const [folders, setFolders] = useState<Folder[]>([]);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [stats, setStats] = useState<{ total: number; last_7d: number }>({ total: 0, last_7d: 0 });

  const [links, setLinks] = useState<LinkRow[]>([]);
  const [selectedOrdered, setSelectedOrdered] = useState<string[]>([]);
  const [savingBio, setSavingBio] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const previewUsername = state.username.trim() || "your-username";
  const patch = (p: Partial<BioState>) => setState((s) => ({ ...s, ...p }));

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const [{ data: page }, { data: linkRows }, { data: bio }, { data: fs }, { data: statRows }] =
        await Promise.all([
          supabase.from("bio_pages").select("*").eq("id", bioPageId).eq("user_id", user.id).maybeSingle(),
          supabase.from("links").select("id, title, short_code, original_url").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: false }),
          supabase.from("bio_links").select("link_id, display_order").eq("bio_page_id", bioPageId).order("display_order", { ascending: true }),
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
      });
      setInitialUsername(p.username);
      setLinks((linkRows ?? []) as LinkRow[]);
      setSelectedOrdered(((bio ?? []) as BioLinkRow[]).map((b) => b.link_id));
      setFolders((fs ?? []) as Folder[]);
      const stat = (statRows ?? [])[0] as { total: number; last_7d: number } | undefined;
      if (stat) setStats({ total: Number(stat.total), last_7d: Number(stat.last_7d) });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, bioPageId]);

  const linksById = useMemo(() => {
    const m = new Map<string, LinkRow>();
    for (const l of links) m.set(l.id, l);
    return m;
  }, [links]);

  const orderedSelected = selectedOrdered.filter((id) => linksById.has(id));
  const unselected = links.filter((l) => !selectedOrdered.includes(l.id));

  function toggleLink(id: string, checked: boolean) {
    setSelectedOrdered((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((x) => x !== id);
    });
  }

  function onDragStart(idx: number) { setDragIndex(idx); }
  function onDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === idx) return;
    setSelectedOrdered((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(idx, 0, moved);
      return next;
    });
    setDragIndex(idx);
  }
  function onDragEnd() { setDragIndex(null); }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const uname = state.username.trim().toLowerCase();
    setUsernameError(null);

    if (!USERNAME_RE.test(uname)) {
      setUsernameError("3–30 chars, lowercase letters, numbers, hyphens only.");
      return;
    }
    if (uname !== initialUsername) {
      const { data: available, error: availErr } = await supabase.rpc(
        "is_username_available",
        { _username: uname, _exclude_bio_page_id: bioPageId },
      );
      if (availErr) { toast.error("Could not check username availability"); return; }
      if (available === false) { setUsernameError("That username is already taken."); return; }
    }

    setSavingProfile(true);
    const { error } = await supabase
      .from("bio_pages")
      .update({
        username: uname,
        bio_text: state.bio_text.trim() || null,
        display_name: state.display_name.trim() || null,
        avatar_url: state.avatar_url.trim() || null,
        folder_id: state.folder_id === NO_FOLDER ? null : state.folder_id,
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
      } as never)
      .eq("id", bioPageId);
    setSavingProfile(false);
    if (error) { toast.error(error.message || "Failed to save"); return; }
    setInitialUsername(uname);
    patch({ username: uname });
    toast.success("Bio page saved");
  }

  async function saveBioLinks() {
    if (!user) return;
    setSavingBio(true);
    const { error: delErr } = await supabase.from("bio_links").delete().eq("bio_page_id", bioPageId);
    if (delErr) { setSavingBio(false); toast.error(delErr.message || "Failed to save bio links"); return; }
    if (orderedSelected.length > 0) {
      const rows = orderedSelected.map((link_id, idx) => ({ bio_page_id: bioPageId, link_id, display_order: idx }));
      const { error: insErr } = await supabase.from("bio_links").insert(rows);
      if (insErr) { setSavingBio(false); toast.error(insErr.message || "Failed to save bio links"); return; }
    }
    setSavingBio(false);
    toast.success("Bio page links updated");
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

  if (notFound) {
    return (
      <Card className="rounded-xl border-border/60">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          This bio page doesn't exist or was deleted.
        </CardContent>
      </Card>
    );
  }

  const previewLinks = orderedSelected
    .map((id) => linksById.get(id))
    .filter(Boolean)
    .map((l) => ({ short_code: l!.short_code, title: l!.title || l!.original_url, original_url: l!.original_url }));

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="rounded-xl border-border/60">
          <CardContent className="flex items-center gap-3 py-4">
            <Eye className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Total views</p>
              <p className="text-xl font-semibold">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-xl border-border/60">
          <CardContent className="flex items-center gap-3 py-4">
            <BarChart3 className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Views (last 7 days)</p>
              <p className="text-xl font-semibold">{stats.last_7d}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Bio page details</CardTitle>
          </div>
          <CardDescription>Public URL, description, curated links, appearance and settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <form onSubmit={saveDetails} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value={state.username} onChange={(e) => patch({ username: e.target.value })} placeholder="your-handle" maxLength={30} disabled={loading} aria-invalid={!!usernameError} autoCapitalize="none" autoCorrect="off" />
              <p className="text-xs text-muted-foreground break-all">
                Your public page: <span className="font-medium text-foreground">{origin}/bio/{previewUsername}</span>
              </p>
              {usernameError && <p className="text-sm text-destructive">{usernameError}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="display_name">Display name (optional)</Label>
                <Input id="display_name" value={state.display_name} onChange={(e) => patch({ display_name: e.target.value })} placeholder="Falls back to profile name" maxLength={80} disabled={loading} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="avatar_url">Avatar URL (optional)</Label>
                <Input id="avatar_url" value={state.avatar_url} onChange={(e) => patch({ avatar_url: e.target.value })} placeholder="Falls back to profile avatar" disabled={loading} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio_text">Bio description</Label>
              <Textarea id="bio_text" value={state.bio_text} onChange={(e) => patch({ bio_text: e.target.value.slice(0, BIO_MAX) })} placeholder="A short line about you (optional)" rows={2} maxLength={BIO_MAX} disabled={loading} />
              <p className="text-xs text-muted-foreground text-right">{state.bio_text.length}/{BIO_MAX}</p>
            </div>

            <div className="space-y-2">
              <Label>Folder</Label>
              <Select value={state.folder_id} onValueChange={(v) => patch({ folder_id: v })} disabled={loading}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_FOLDER}>Uncategorized</SelectItem>
                  {folders.map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                </SelectContent>
              </Select>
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

                <div className="space-y-2">
                  <Label>Background image</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) void onUploadBg(f); e.target.value = ""; }}
                      />
                      <Button asChild type="button" variant="outline" size="sm" disabled={uploadingBg}>
                        <span>{uploadingBg ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Upload image</span>
                      </Button>
                    </label>
                    {state.background_image_url && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => patch({ background_image_url: null })}>
                        <X className="mr-1.5 h-4 w-4" /> Remove
                      </Button>
                    )}
                  </div>
                  {state.background_image_url && (
                    <div className="mt-2 h-24 w-full rounded-md border border-border/60 bg-cover bg-center" style={{ backgroundImage: `url(${state.background_image_url})` }} />
                  )}
                  <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5MB.</p>
                </div>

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
                  <div className="grid grid-cols-3 gap-3">
                    {BIO_TEMPLATES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => patch({ display_template: t.id })}
                        className={`rounded-lg border-2 p-3 text-left transition ${state.display_template === t.id ? "border-primary ring-2 ring-primary/30" : "border-border/60"}`}
                      >
                        <div className="mb-2 flex h-16 items-center justify-center rounded bg-muted">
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
                        </div>
                        <p className="text-sm font-medium">{t.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Live preview</Label>
                  <div className="overflow-hidden rounded-lg border border-border/60" style={{ height: 360 }}>
                    <BioPageView
                      previewMode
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
                      }}
                      links={previewLinks.length ? previewLinks : [
                        { short_code: "demo", title: "Example link", original_url: "" },
                        { short_code: "demo2", title: "Another link", original_url: "" },
                      ]}
                    />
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
              </CollapsibleContent>
            </Collapsible>

            <Button type="submit" disabled={loading || savingProfile}>
              {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save details
            </Button>
          </form>

          {/* Links picker */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Links on this bio page</h3>
              <p className="text-xs text-muted-foreground">Pick which active links appear, then drag to reorder.</p>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading links…
              </div>
            ) : links.length === 0 ? (
              <p className="text-sm text-muted-foreground">You don't have any active links yet.</p>
            ) : (
              <div className="space-y-4">
                {orderedSelected.length > 0 && (
                  <ul className="space-y-1.5">
                    {orderedSelected.map((id, idx) => {
                      const l = linksById.get(id)!;
                      return (
                        <li
                          key={id}
                          draggable
                          onDragStart={() => onDragStart(idx)}
                          onDragOver={(e) => onDragOver(e, idx)}
                          onDragEnd={onDragEnd}
                          className={`flex items-center gap-2 rounded-md border border-border/60 bg-card px-2.5 py-2 ${dragIndex === idx ? "opacity-60" : ""}`}
                        >
                          <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab shrink-0" />
                          <Checkbox checked onCheckedChange={() => toggleLink(id, false)} aria-label="Remove from bio page" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{l.title || l.original_url}</p>
                            <p className="truncate text-xs text-muted-foreground">/{l.short_code}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {unselected.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">Available links</p>
                    <ul className="space-y-1.5">
                      {unselected.map((l) => (
                        <li key={l.id} className="flex items-center gap-2 rounded-md border border-border/40 px-2.5 py-2">
                          <span className="h-4 w-4 shrink-0" />
                          <Checkbox checked={false} onCheckedChange={(v) => toggleLink(l.id, v === true)} aria-label="Add to bio page" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{l.title || l.original_url}</p>
                            <p className="truncate text-xs text-muted-foreground">/{l.short_code}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <Button onClick={saveBioLinks} disabled={savingBio}>
                  {savingBio ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  Save bio page links
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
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
