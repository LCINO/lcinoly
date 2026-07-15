import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FolderOpen, HardDrive, Loader2, Save, ShieldAlert, FileType2, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import {
  adminMediaTopUsers,
  updateMediaSettings,
} from "@/lib/media.functions";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/_admin/dashboard/admin/media")({
  head: () => ({ meta: [{ title: "Media limits — Admin" }] }),
  component: AdminMediaPage,
});

type MediaSettings = Tables<"media_settings">;

const MIME_PRESETS: Array<{ label: string; mimes: string[] }> = [
  { label: "Images", mimes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"] },
  { label: "Videos", mimes: ["video/mp4", "video/webm", "video/quicktime"] },
  { label: "Audio", mimes: ["audio/mpeg", "audio/wav", "audio/ogg"] },
  { label: "PDF", mimes: ["application/pdf"] },
  { label: "Archives", mimes: ["application/zip", "application/x-7z-compressed", "application/x-rar-compressed"] },
];

function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function AdminMediaPage() {
  const qc = useQueryClient();
  const saveFn = useServerFn(updateMediaSettings);
  const topFn = useServerFn(adminMediaTopUsers);

  const settingsQuery = useQuery({
    queryKey: ["media_settings", "admin"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("media_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle();
      if (error) throw error;
      return data as MediaSettings;
    },
  });

  const topUsersQuery = useQuery({
    queryKey: ["media_top_users"],
    queryFn: async () => await topFn(),
  });

  const [form, setForm] = useState<Partial<MediaSettings>>({});
  const [newMime, setNewMime] = useState("");
  const [newKw, setNewKw] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settingsQuery.data) setForm(settingsQuery.data);
  }, [settingsQuery.data]);

  if (settingsQuery.isLoading || !form.allowed_mime_types) {
    return (
      <div className="mx-auto flex max-w-5xl items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const quotaMB = Math.round((form.per_user_quota_bytes ?? 0) / (1024 * 1024));
  const maxMB = Math.round((form.max_file_size_bytes ?? 0) / (1024 * 1024));

  const save = async () => {
    setSaving(true);
    try {
      await saveFn({
        data: {
          per_user_quota_bytes: form.per_user_quota_bytes,
          max_file_size_bytes: form.max_file_size_bytes,
          allowed_mime_types: form.allowed_mime_types,
          block_adult_content: form.block_adult_content,
          adult_keyword_blocklist: form.adult_keyword_blocklist,
        },
      });
      toast.success("Media limits saved");
      void qc.invalidateQueries({ queryKey: ["media_settings"] });
      void qc.invalidateQueries({ queryKey: ["media_settings", "admin"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleMime = (mime: string) => {
    setForm((f) => {
      const list = f.allowed_mime_types ?? [];
      return {
        ...f,
        allowed_mime_types: list.includes(mime)
          ? list.filter((m) => m !== mime)
          : [...list, mime],
      };
    });
  };

  const addMime = () => {
    const m = newMime.trim();
    if (!m) return;
    setForm((f) => ({
      ...f,
      allowed_mime_types: Array.from(new Set([...(f.allowed_mime_types ?? []), m])),
    }));
    setNewMime("");
  };

  const addKw = () => {
    const k = newKw.trim().toLowerCase();
    if (!k) return;
    setForm((f) => ({
      ...f,
      adult_keyword_blocklist: Array.from(new Set([...(f.adult_keyword_blocklist ?? []), k])),
    }));
    setNewKw("");
  };

  const removeKw = (kw: string) => {
    setForm((f) => ({
      ...f,
      adult_keyword_blocklist: (f.adult_keyword_blocklist ?? []).filter((k) => k !== kw),
    }));
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary-glow/20">
          <FolderOpen className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Media limits</h1>
          <p className="text-sm text-muted-foreground">
            Control per-user quota, file size, allowed types and adult-content policy.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="premium-card">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary-glow/20">
                <HardDrive className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle>Quota &amp; size</CardTitle>
                <CardDescription>Values are in megabytes.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Per-user quota (MB)</Label>
              <Input
                type="number"
                min={0}
                value={quotaMB}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    per_user_quota_bytes: Math.max(0, Number(e.target.value)) * 1024 * 1024,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Currently {formatBytes(form.per_user_quota_bytes ?? 0)} per user.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Max file size (MB)</Label>
              <Input
                type="number"
                min={1}
                value={maxMB}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    max_file_size_bytes: Math.max(1, Number(e.target.value)) * 1024 * 1024,
                  }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Currently {formatBytes(form.max_file_size_bytes ?? 0)} per file.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-400/10">
                <ShieldAlert className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <CardTitle>Adult content</CardTitle>
                <CardDescription>Block filenames matching any keyword below.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-secondary/40 p-3">
              <div>
                <p className="text-sm font-medium">Enable filename blocklist</p>
                <p className="text-xs text-muted-foreground">
                  Applied on the server for every upload.
                </p>
              </div>
              <Switch
                checked={!!form.block_adult_content}
                onCheckedChange={(v) => setForm((f) => ({ ...f, block_adult_content: v }))}
              />
            </label>
            <div className="space-y-2">
              <Label>Keywords</Label>
              <div className="flex flex-wrap gap-2">
                {(form.adult_keyword_blocklist ?? []).map((kw) => (
                  <Badge key={kw} variant="secondary" className="gap-1">
                    {kw}
                    <button
                      onClick={() => removeKw(kw)}
                      className="ml-1 rounded-full p-0.5 hover:bg-destructive/20"
                      aria-label={`Remove ${kw}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newKw}
                  onChange={(e) => setNewKw(e.target.value)}
                  placeholder="Add keyword…"
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addKw())}
                />
                <Button variant="secondary" onClick={addKw}>
                  Add
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="premium-card">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary-glow/20">
              <FileType2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>Allowed file types</CardTitle>
              <CardDescription>Toggle presets or add custom MIME types.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            {MIME_PRESETS.map((preset) => (
              <div key={preset.label} className="rounded-lg border border-border/60 p-3">
                <p className="mb-2 text-sm font-medium">{preset.label}</p>
                <div className="flex flex-wrap gap-2">
                  {preset.mimes.map((m) => {
                    const on = form.allowed_mime_types?.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMime(m)}
                        className={
                          on
                            ? "rounded-full border border-primary/60 bg-primary/15 px-3 py-1 text-xs font-medium text-primary"
                            : "rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs text-muted-foreground hover:border-primary/40"
                        }
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={newMime}
              placeholder="e.g. application/json"
              onChange={(e) => setNewMime(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addMime())}
            />
            <Button variant="secondary" onClick={addMime}>
              Add custom
            </Button>
          </div>
          {(form.allowed_mime_types ?? []).length > 0 && (
            <div className="rounded-lg bg-secondary/30 p-3 text-xs text-muted-foreground">
              Total allowed: {(form.allowed_mime_types ?? []).length} type(s).
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} size="lg">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save changes
        </Button>
      </div>

      <Card className="premium-card">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary-glow/20">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>Top users by storage</CardTitle>
              <CardDescription>Snapshot of the heaviest media consumers.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {topUsersQuery.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : (topUsersQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No media uploaded yet.</p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border/60">
              <table className="w-full text-sm">
                <thead className="bg-secondary/40">
                  <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">User</th>
                    <th className="px-4 py-2.5 font-medium">Files</th>
                    <th className="px-4 py-2.5 text-right font-medium">Used</th>
                  </tr>
                </thead>
                <tbody>
                  {(topUsersQuery.data ?? []).map((r) => (
                    <tr
                      key={r.user_id}
                      className="border-t border-border/40 transition-colors hover:bg-secondary/30"
                    >
                      <td className="px-4 py-2.5 font-medium">{r.email ?? r.user_id.slice(0, 8)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{Number(r.file_count)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{formatBytes(Number(r.used_bytes))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
