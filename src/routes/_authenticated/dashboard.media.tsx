import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import JSZip from "jszip";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  CloudUpload,
  Copy,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  MoreVertical,
  Pencil,
  RotateCw,
  Search,
  SquareDashed,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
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

import { cn } from "@/lib/utils";
import { convertImageToWebp, getImageDimensions } from "@/lib/webp";
import {
  deleteMedia,
  deleteManyMedia,
  registerMediaUpload,
  renameMedia,
} from "@/lib/media.functions";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/dashboard/media")({
  head: () => ({
    meta: [
      { title: "Media Library — Lcinoly" },
      {
        name: "description",
        content:
          "Upload, preview and organize your images, videos, SVGs and PDFs with live storage usage.",
      },
    ],
  }),
  component: MediaPage,
});

type MediaRow = Tables<"media_files">;
type MediaSettings = Tables<"media_settings">;

const BUCKET = "user-media";

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 100);
}

function categoryOf(mime: string): "image" | "video" | "doc" | "other" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "doc";
  return "other";
}

function MediaPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const registerFn = useServerFn(registerMediaUpload);
  const renameFn = useServerFn(renameMedia);
  const deleteFn = useServerFn(deleteMedia);
  const deleteManyFn = useServerFn(deleteManyMedia);

  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState<null | "delete" | "download">(null);

  const [webpEnabled, setWebpEnabled] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | "image" | "video" | "doc" | "other">("all");
  const [sort, setSort] = useState<"recent" | "oldest" | "largest" | "name">("recent");
  const [uploads, setUploads] = useState<
    Array<{
      id: string;
      name: string;
      size: number;
      progress: number;
      status: "uploading" | "done" | "error";
      message?: string;
      file: File;
    }>
  >([]);
  const [renaming, setRenaming] = useState<MediaRow | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const settingsQuery = useQuery({
    queryKey: ["media_settings"],
    queryFn: async (): Promise<MediaSettings> => {
      const { data, error } = await supabase
        .from("media_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Media settings not configured.");
      return data;
    },
    staleTime: 60_000,
  });

  const filesQuery = useQuery({
    queryKey: ["media_files", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<MediaRow[]> => {
      const { data, error } = await supabase
        .from("media_files")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const usageQuery = useQuery({
    queryKey: ["media_usage", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_media_usage", {
        _user_id: user!.id,
      });
      if (error) throw error;
      const row = data?.[0];
      return {
        used: Number(row?.used_bytes ?? 0),
        count: Number(row?.file_count ?? 0),
        quota: Number(row?.quota_bytes ?? 0),
      };
    },
  });

  // Realtime: refresh on any change to this user's files.
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`media-files-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "media_files", filter: `user_id=eq.${user.id}` },
        () => {
          void qc.invalidateQueries({ queryKey: ["media_files", user.id] });
          void qc.invalidateQueries({ queryKey: ["media_usage", user.id] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, qc]);

  const filtered = useMemo(() => {
    const list = filesQuery.data ?? [];
    const s = search.trim().toLowerCase();
    const out = list.filter((r) => {
      if (category !== "all" && categoryOf(r.mime_type) !== category) return false;
      if (s && !r.name.toLowerCase().includes(s)) return false;
      return true;
    });
    switch (sort) {
      case "oldest":
        return [...out].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
      case "largest":
        return [...out].sort((a, b) => b.size_bytes - a.size_bytes);
      case "name":
        return [...out].sort((a, b) => a.name.localeCompare(b.name));
      default:
        return [...out].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    }
  }, [filesQuery.data, search, category, sort]);

  const uploadOne = useCallback(
    async (raw: File, retryId?: string) => {
      if (!user) return;
      const uploadId = retryId ?? crypto.randomUUID();
      if (retryId) {
        setUploads((u) =>
          u.map((x) =>
            x.id === retryId
              ? { ...x, progress: 0, status: "uploading", message: undefined }
              : x,
          ),
        );
      } else {
        setUploads((u) => [
          ...u,
          {
            id: uploadId,
            name: raw.name,
            size: raw.size,
            progress: 0,
            status: "uploading",
            file: raw,
          },
        ]);
      }
      try {
        const settings = settingsQuery.data;
        if (!settings) throw new Error("Settings still loading.");

        // Client-side pre-checks (server re-validates).
        if (
          settings.allowed_mime_types.length > 0 &&
          !settings.allowed_mime_types.includes(raw.type)
        ) {
          throw new Error(`Type not allowed: ${raw.type || "unknown"}`);
        }
        if (raw.size > settings.max_file_size_bytes) {
          const mb = (settings.max_file_size_bytes / (1024 * 1024)).toFixed(0);
          throw new Error(`File exceeds ${mb} MB.`);
        }
        if (settings.block_adult_content) {
          const lower = raw.name.toLowerCase();
          const hit = settings.adult_keyword_blocklist.find((k) => lower.includes(k.toLowerCase()));
          if (hit) throw new Error("Filename blocked by workspace policy.");
        }

        // Optional WebP conversion.
        let file = raw;
        if (webpEnabled) {
          const { file: converted, converted: didConvert } = await convertImageToWebp(raw);
          if (didConvert) {
            file = converted;
            setUploads((u) =>
              u.map((x) =>
                x.id === uploadId ? { ...x, name: converted.name, size: converted.size } : x,
              ),
            );
          }
        }

        const dims = await getImageDimensions(file);

        const objectId = crypto.randomUUID();
        const path = `${user.id}/${objectId}-${safeFileName(file.name)}`;

        setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, progress: 30 } : x)));
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
          contentType: file.type,
          upsert: false,
        });
        if (upErr) throw new Error(upErr.message);

        setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, progress: 75 } : x)));
        await registerFn({
          data: {
            path,
            width: dims?.width ?? null,
            height: dims?.height ?? null,
          },
        });

        setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, progress: 100, status: "done" } : x)));
        // Auto-remove completed rows after a moment
        setTimeout(() => {
          setUploads((u) => u.filter((x) => x.id !== uploadId));
        }, 2200);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Upload failed";
        setUploads((u) => u.map((x) => (x.id === uploadId ? { ...x, status: "error", message } : x)));
        toast.error(message);
      }
    },
    [user, webpEnabled, settingsQuery.data, registerFn],
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const onFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => void uploadOne(f));
  };

  const handleRename = async () => {
    if (!renaming) return;
    const name = renameValue.trim();
    if (!name) return;
    try {
      await renameFn({ data: { id: renaming.id, name } });
      toast.success("Renamed");
      setRenaming(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rename failed");
    }
  };

  const handleDelete = async (row: MediaRow) => {
    if (!confirm(`Delete “${row.name}”? This cannot be undone.`)) return;
    try {
      await deleteFn({ data: { id: row.id } });
      toast.success("Deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const selectAllFiltered = () => {
    setSelected(new Set(filtered.map((r) => r.id)));
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (!confirm(`Delete ${ids.length} file${ids.length === 1 ? "" : "s"}? This cannot be undone.`))
      return;
    setBulkBusy("delete");
    try {
      const res = await deleteManyFn({ data: { ids } });
      toast.success(`Deleted ${res.deleted} file${res.deleted === 1 ? "" : "s"}`);
      exitSelectMode();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk delete failed");
    } finally {
      setBulkBusy(null);
    }
  };

  const handleBulkDownload = async () => {
    const rows = (filesQuery.data ?? []).filter((r) => selected.has(r.id) && r.signed_url);
    if (rows.length === 0) {
      toast.error("No downloadable files selected");
      return;
    }
    setBulkBusy("download");
    const toastId = toast.loading(`Preparing ZIP (0/${rows.length})…`);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      let done = 0;
      for (const row of rows) {
        try {
          const res = await fetch(row.signed_url!);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          // Ensure unique filenames inside the archive
          let name = row.name || "file";
          if (usedNames.has(name)) {
            const dot = name.lastIndexOf(".");
            const base = dot > 0 ? name.slice(0, dot) : name;
            const ext = dot > 0 ? name.slice(dot) : "";
            let i = 2;
            while (usedNames.has(`${base} (${i})${ext}`)) i++;
            name = `${base} (${i})${ext}`;
          }
          usedNames.add(name);
          zip.file(name, blob);
        } catch (err) {
          console.error("zip: failed to fetch", row.name, err);
        }
        done++;
        toast.loading(`Preparing ZIP (${done}/${rows.length})…`, { id: toastId });
      }
      const archive = await zip.generateAsync(
        { type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } },
        (meta) => {
          toast.loading(`Compressing ${Math.round(meta.percent)}%…`, { id: toastId });
        },
      );
      const url = URL.createObjectURL(archive);
      const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const a = document.createElement("a");
      a.href = url;
      a.download = `media-${stamp}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.success(`Downloaded ${rows.length} file${rows.length === 1 ? "" : "s"} as ZIP`, {
        id: toastId,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ZIP download failed", { id: toastId });
    } finally {
      setBulkBusy(null);
    }
  };

  const usage = usageQuery.data;
  const usedPct = usage && usage.quota > 0 ? Math.min(100, (usage.used / usage.quota) * 100) : 0;
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((r) => selected.has(r.id));

  return (
    <>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Usage ring + summary */}
        <Card className="premium-card overflow-hidden">
          <CardContent className="grid gap-6 p-6 md:grid-cols-[220px_1fr] md:items-center">
            <UsageRing pct={usedPct} />
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-2xl font-semibold tracking-tight">Media Library</h2>
                <span className="text-sm text-muted-foreground">
                  {usage ? `${usage.count} files` : "—"}
                </span>
              </div>
              <div className="space-y-2">
                <Progress value={usedPct} className="h-2" />
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                  <span>
                    <span className="font-medium text-foreground">
                      {usage ? formatBytes(usage.used) : "—"}
                    </span>{" "}
                    used
                  </span>
                  <span>
                    {usage
                      ? `${formatBytes(Math.max(0, usage.quota - usage.used))} remaining of ${formatBytes(usage.quota)}`
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Uploader */}
        <Card
          className={cn(
            "premium-card border-dashed transition-all",
            dragOver && "ring-2 ring-primary/60",
          )}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            onFiles(e.dataTransfer.files);
          }}
        >
          <CardContent className="p-6">
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary-glow/20">
                <CloudUpload className="h-7 w-7 text-primary" />
              </div>
              <div>
                <p className="text-base font-medium">Drop files here or click to upload</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Images, videos, PDFs and more —{" "}
                  {settingsQuery.data
                    ? `${formatBytes(settingsQuery.data.max_file_size_bytes)} per file`
                    : "loading limits…"}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Button onClick={() => inputRef.current?.click()}>
                  <CloudUpload className="mr-2 h-4 w-4" />
                  Choose files
                </Button>
                <label className="flex items-center gap-2 rounded-lg border border-border/60 bg-secondary/40 px-3 py-2 text-sm">
                  <Wand2 className="h-4 w-4 text-primary" />
                  <span>Convert images to WebP</span>
                  <Switch checked={webpEnabled} onCheckedChange={setWebpEnabled} />
                </label>
              </div>
              <input
                ref={inputRef}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  onFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {uploads.length > 0 && (
              <div className="space-y-2 border-t border-border/60 pt-4">
                <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                  <span>
                    {uploads.filter((u) => u.status === "uploading").length > 0
                      ? `Uploading ${uploads.filter((u) => u.status === "uploading").length} of ${uploads.length}…`
                      : uploads.some((u) => u.status === "error")
                        ? `${uploads.filter((u) => u.status === "error").length} failed`
                        : "All uploads complete"}
                  </span>
                  {uploads.some((u) => u.status !== "uploading") && (
                    <button
                      type="button"
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                      onClick={() =>
                        setUploads((list) => list.filter((x) => x.status === "uploading"))
                      }
                    >
                      Clear completed
                    </button>
                  )}
                </div>
                {uploads.map((u) => (
                  <div
                    key={u.id}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors",
                      u.status === "error"
                        ? "border-destructive/40 bg-destructive/5"
                        : u.status === "done"
                          ? "border-emerald-500/40 bg-emerald-500/5"
                          : "border-border/60 bg-secondary/40",
                    )}
                    role="status"
                    aria-live="polite"
                  >
                    {u.status === "uploading" ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                    ) : u.status === "done" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate font-medium">{u.name}</p>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {u.status === "uploading"
                            ? `${u.progress}%`
                            : u.status === "done"
                              ? "Done"
                              : "Failed"}
                        </span>
                      </div>
                      {u.status === "error" ? (
                        <p className="mt-0.5 truncate text-xs text-destructive" title={u.message}>
                          {u.message}
                        </p>
                      ) : (
                        <Progress
                          value={u.status === "done" ? 100 : u.progress}
                          className="mt-1 h-1.5"
                        />
                      )}
                    </div>
                    {u.status === "error" && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() => void uploadOne(u.file, u.id)}
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          Retry
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Dismiss"
                          onClick={() =>
                            setUploads((list) => list.filter((x) => x.id !== u.id))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                    {u.status === "done" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0"
                        aria-label="Dismiss"
                        onClick={() =>
                          setUploads((list) => list.filter((x) => x.id !== u.id))
                        }
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search filenames…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="image">Images</SelectItem>
              <SelectItem value="video">Videos</SelectItem>
              <SelectItem value="doc">Documents</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most recent</SelectItem>
              <SelectItem value="oldest">Oldest</SelectItem>
              <SelectItem value="largest">Largest</SelectItem>
              <SelectItem value="name">Name (A–Z)</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={selectMode ? "default" : "outline"}
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            className="ml-auto"
          >
            {selectMode ? (
              <>
                <X className="mr-2 h-4 w-4" /> Done
              </>
            ) : (
              <>
                <CheckSquare className="mr-2 h-4 w-4" /> Select
              </>
            )}
          </Button>
        </div>

        {/* Bulk action toolbar */}
        {selectMode && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-secondary/40 px-4 py-3">
            <span className="text-sm font-medium">
              {selected.size} selected
              {filtered.length > 0 && (
                <span className="ml-1 text-muted-foreground">
                  of {filtered.length}
                </span>
              )}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => (allFilteredSelected ? setSelected(new Set()) : selectAllFiltered())}
              disabled={filtered.length === 0}
            >
              <SquareDashed className="mr-2 h-4 w-4" />
              {allFilteredSelected ? "Clear" : "Select all"}
            </Button>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={selected.size === 0 || bulkBusy !== null}
                onClick={() => void handleBulkDownload()}
              >
                {bulkBusy === "download" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Download
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={selected.size === 0 || bulkBusy !== null}
                onClick={() => void handleBulkDelete()}
              >
                {bulkBusy === "delete" ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-2 h-4 w-4" />
                )}
                Delete
              </Button>
            </div>
          </div>
        )}

        {/* Grid */}
        {filesQuery.isLoading ? (
          <div className="py-12 text-center text-muted-foreground">
            <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 py-16 text-center">
            <ImageIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
            <p className="font-medium">No files match your filters</p>
            <p className="text-sm text-muted-foreground">Upload something to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {filtered.map((row) => (
              <MediaTile
                key={row.id}
                row={row}
                selectMode={selectMode}
                selected={selected.has(row.id)}
                onToggleSelect={() => toggleSelect(row.id)}
                onCopy={async () => {
                  if (!row.signed_url) return;
                  await navigator.clipboard.writeText(row.signed_url);
                  toast.success("URL copied");
                }}
                onRename={() => {
                  setRenameValue(row.name);
                  setRenaming(row);
                }}
                onDelete={() => void handleDelete(row)}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!renaming} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
          </DialogHeader>
          <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} autoFocus />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button onClick={handleRename}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function UsageRing({ pct }: { pct: number }) {
  const r = 60;
  const c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return (
    <div className="relative mx-auto flex h-[180px] w-[180px] items-center justify-center">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} stroke="oklch(0.35 0.05 265 / 0.35)" strokeWidth="12" fill="none" />
        <circle
          cx="80"
          cy="80"
          r={r}
          stroke="url(#usage-grad)"
          strokeWidth="12"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
        <defs>
          <linearGradient id="usage-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.68 0.22 285)" />
            <stop offset="100%" stopColor="oklch(0.78 0.22 300)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-semibold tracking-tight">{pct.toFixed(0)}%</span>
        <span className="text-xs uppercase tracking-widest text-muted-foreground">used</span>
      </div>
    </div>
  );
}

function MediaTile({
  row,
  onCopy,
  onRename,
  onDelete,
  selectMode = false,
  selected = false,
  onToggleSelect,
}: {
  row: MediaRow;
  onCopy: () => void;
  onRename: () => void;
  onDelete: () => void;
  selectMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const cat = categoryOf(row.mime_type);
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-card shadow-sm transition-all",
        selected
          ? "border-primary ring-2 ring-primary/60"
          : "border-border/60 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_8px_30px_-8px_var(--primary-glow)]",
        selectMode && "cursor-pointer",
      )}
      onClick={selectMode ? onToggleSelect : undefined}
    >
      <div className="relative aspect-square overflow-hidden bg-secondary/40">
        {cat === "image" && row.signed_url ? (
          <img
            src={row.signed_url}
            alt={row.name}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : cat === "video" && row.signed_url ? (
          <video src={row.signed_url} className="h-full w-full object-cover" muted preload="metadata" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            {cat === "video" ? (
              <Film className="h-10 w-10 text-muted-foreground" />
            ) : cat === "doc" ? (
              <FileText className="h-10 w-10 text-muted-foreground" />
            ) : (
              <ImageIcon className="h-10 w-10 text-muted-foreground" />
            )}
          </div>
        )}

        {selectMode && (
          <div
            className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-md bg-black/60 backdrop-blur"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect?.();
            }}
          >
            <Checkbox checked={selected} onCheckedChange={() => onToggleSelect?.()} />
          </div>
        )}

        {!selectMode && (
          <div className="absolute right-2 top-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="secondary" className="h-8 w-8 bg-black/50 text-white hover:bg-black/70">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={onCopy}>
                  <Copy className="mr-2 h-4 w-4" /> Copy URL
                </DropdownMenuItem>
                {row.signed_url && (
                  <DropdownMenuItem asChild>
                    <a href={row.signed_url} download={row.name} target="_blank" rel="noreferrer">
                      <Download className="mr-2 h-4 w-4" /> Download
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={onRename}>
                  <Pencil className="mr-2 h-4 w-4" /> Rename
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
      <div className="space-y-1 p-3">
        <p className="truncate text-sm font-medium" title={row.name}>
          {row.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatBytes(row.size_bytes)}
          {row.width && row.height ? ` · ${row.width}×${row.height}` : ""}
        </p>
      </div>
    </div>
  );
}
