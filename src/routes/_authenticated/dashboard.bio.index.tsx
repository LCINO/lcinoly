import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Contact,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  FolderPlus,
  Folder,
  Info,
  Eye,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useIsExemptFromLimits } from "@/hooks/use-is-exempt-from-limits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { buildBioUrl } from "@/lib/bio-url";
import { useUncategorizedLabel } from "@/hooks/use-uncategorized-label";
import { UncategorizedRenameMenu } from "@/components/UncategorizedRenameMenu";

export const Route = createFileRoute("/_authenticated/dashboard/bio/")({
  head: () => ({ meta: [{ title: "Bio Pages — Lcinoly" }] }),
  component: BioListPage,
});

const USERNAME_RE = /^[a-z0-9-]{3,30}$/;
const NO_FOLDER = "__none__";

type Folder = { id: string; name: string };
type BioPage = {
  id: string;
  username: string;
  bio_text: string | null;
  display_name: string | null;
  avatar_url: string | null;
  folder_id: string | null;
  domain_id: string | null;
  use_subdomain: boolean;
  domain: string | null;
  created_at: string;
  link_count: number;
  hits: number;
};

function BioListPage() {
  const { user } = useAuth();
  const isExempt = useIsExemptFromLimits();
  const { label: uncategorizedLabel } = useUncategorizedLabel("bio");
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<BioPage[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [maxPages, setMaxPages] = useState<number>(1);


  const reload = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: bp }, { data: fs }, { data: setting }] = await Promise.all([
      supabase
        .from("bio_pages")
        .select("id, username, bio_text, display_name, avatar_url, folder_id, domain_id, use_subdomain, created_at, custom_domains(domain)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("bio_folders")
        .select("id, name")
        .eq("user_id", user.id)
        .order("name", { ascending: true }),
      supabase
        .from("app_settings")
        .select("value_int")
        .eq("key", "max_bio_pages_per_user")
        .maybeSingle(),
    ]);

    const pageIds = (bp ?? []).map((p) => p.id);
    const counts = new Map<string, number>();
    const hits = new Map<string, number>();
    if (pageIds.length > 0) {
      const [{ data: links }, { data: viewRows }] = await Promise.all([
        supabase
          .from("bio_page_blocks")
          .select("bio_page_id")
          .eq("block_type", "link_button")
          .in("bio_page_id", pageIds),
        supabase.rpc("get_bio_page_view_counts", { _bio_page_ids: pageIds }),
      ]);
      for (const row of links ?? []) {
        counts.set(row.bio_page_id, (counts.get(row.bio_page_id) ?? 0) + 1);
      }
      for (const row of (viewRows ?? []) as Array<{ bio_page_id: string; total: number }>) {
        hits.set(row.bio_page_id, Number(row.total));
      }
    }
    setPages(
      (bp ?? []).map((p) => {
        const cd = (p as { custom_domains?: { domain: string } | { domain: string }[] | null })
          .custom_domains;
        const domain = Array.isArray(cd) ? (cd[0]?.domain ?? null) : (cd?.domain ?? null);
        return {
          id: p.id,
          username: p.username,
          bio_text: p.bio_text,
          display_name: p.display_name,
          avatar_url: p.avatar_url,
          folder_id: p.folder_id,
          domain_id: (p as { domain_id: string | null }).domain_id,
          use_subdomain: !!(p as { use_subdomain?: boolean }).use_subdomain,
          domain,
          created_at: p.created_at,
          link_count: counts.get(p.id) ?? 0,
          hits: hits.get(p.id) ?? 0,
        };
      }),
    );
    setFolders((fs ?? []) as Folder[]);
    setMaxPages(setting?.value_int ?? 1);
    setLoading(false);
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const atLimit = !isExempt && pages.length >= maxPages;

  const grouped = new Map<string, BioPage[]>();
  // Seed every known folder so empty ones still appear as sections.
  for (const f of folders) grouped.set(f.id, []);
  grouped.set(NO_FOLDER, []);
  for (const p of pages) {
    const key = p.folder_id ?? NO_FOLDER;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(p);
  }
  // Hide the Uncategorized bucket only when there's nothing in it AND
  // the user has at least one folder to show.
  if ((grouped.get(NO_FOLDER)?.length ?? 0) === 0 && folders.length > 0) {
    grouped.delete(NO_FOLDER);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Contact className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Bio Pages</h2>
            <p className="text-sm text-muted-foreground">
              Publish multiple public link-in-bio pages, grouped into folders.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <FolderDialog onCreated={() => void reload()} />
          <CreateBioPageDialog
            folders={folders}
            disabled={atLimit || loading}
            onCreated={() => void reload()}
          />
        </div>
      </div>

      {atLimit && !loading && (
        <div className="flex items-start gap-2 rounded-md border border-border/60 bg-muted/40 px-4 py-3 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            You've reached your bio page limit ({maxPages}). Contact support to
            increase this.
          </p>
        </div>
      )}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : pages.length === 0 && folders.length === 0 ? (
        <Card className="rounded-xl border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Contact className="h-6 w-6" />
            </div>
            <div>
              <p className="font-medium">No bio pages yet</p>
              <p className="text-sm text-muted-foreground">
                Create your first bio page to share a public link-in-bio URL.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {[...grouped.entries()]
            .sort(([a], [b]) => {
              if (a === NO_FOLDER) return 1;
              if (b === NO_FOLDER) return -1;
              const an = folders.find((f) => f.id === a)?.name ?? "";
              const bn = folders.find((f) => f.id === b)?.name ?? "";
              return an.localeCompare(bn);
            })
            .map(([folderId, items]) => {
              const name =
                folderId === NO_FOLDER
                  ? uncategorizedLabel
                  : folders.find((f) => f.id === folderId)?.name ?? "Folder";
              return (
                <div key={folderId} className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Folder className="h-4 w-4" />
                    <span>{name}</span>
                    <span className="text-xs">({items.length})</span>
                    {folderId === NO_FOLDER ? (
                      <UncategorizedRenameMenu kind="bio" />
                    ) : (
                      <FolderMenu
                        folder={{ id: folderId, name }}
                        onChanged={() => void reload()}
                      />
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {items.map((p) => (
                      <BioPageRow
                        key={p.id}
                        page={p}
                        onDeleted={() => void reload()}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}

function BioPageRow({ page, onDeleted }: { page: BioPage; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from("bio_pages").delete().eq("id", page.id);
    setDeleting(false);
    setConfirmOpen(false);
    if (error) {
      toast.error(error.message || "Failed to delete");
      return;
    }
    toast.success("Bio page deleted");
    onDeleted();
  };

  return (
    <Card className="premium-card">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="truncate text-base sm:text-lg">@{page.username}</CardTitle>
            <CardDescription className="truncate">
              {page.display_name || page.bio_text || "No description"}
            </CardDescription>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              <Eye className="h-3.5 w-3.5" /> {page.hits}
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              {page.link_count} {page.link_count === 1 ? "link" : "links"}
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2 pt-0">
        <Button asChild size="default" variant="outline" className="h-10 px-4">
          <a
            href={buildBioUrl(page.username, page.domain, page.use_subdomain)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="mr-2 h-4 w-4" /> View
          </a>
        </Button>
        <Button asChild size="default" className="h-10 px-4">
          <RouterLink
            to="/dashboard/bio/$bioPageId"
            params={{ bioPageId: page.id }}
          >
            <Pencil className="mr-2 h-4 w-4" /> Edit
          </RouterLink>
        </Button>
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <Button
            size="default"
            variant="ghost"
            className="h-10 px-4 text-destructive hover:text-destructive"
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" /> Delete
          </Button>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this bio page?</AlertDialogTitle>
              <AlertDialogDescription>
                @{page.username} and all of its curated links will be removed.
                This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  void handleDelete();
                }}
                disabled={deleting}
              >
                {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

function FolderDialog({ onCreated }: { onCreated: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from("bio_folders")
      .insert({ user_id: user.id, name: name.trim() });
    setSaving(false);
    if (error) {
      toast.error(error.message || "Failed to create folder");
      return;
    }
    toast.success("Folder created");
    setName("");
    setOpen(false);
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FolderPlus className="mr-1.5 h-4 w-4" /> New folder
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New folder</DialogTitle>
          <DialogDescription>
            Folders help you organize your bio pages.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="folder-name">Folder name</Label>
            <Input
              id="folder-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Marketing"
              maxLength={60}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateBioPageDialog({
  folders,
  disabled,
  onCreated,
}: {
  folders: Folder[];
  disabled: boolean;
  onCreated: () => void;
}) {
  const { user } = useAuth();
  const { label: uncategorizedLabel } = useUncategorizedLabel("bio");
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [bioText, setBioText] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [folderId, setFolderId] = useState<string>(NO_FOLDER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    const uname = username.trim().toLowerCase();
    if (!USERNAME_RE.test(uname)) {
      setError("Username must be 3–30 lowercase letters, numbers, or hyphens.");
      return;
    }
    setSaving(true);
    const { data: available, error: availErr } = await supabase.rpc(
      "is_username_available",
      {
        _username: uname,
        _exclude_bio_page_id: undefined,
        _domain_id: undefined,
        _use_subdomain: false,
      },
    );
    if (availErr) {
      console.error("is_username_available RPC failed", availErr);
      setSaving(false);
      setError("Could not check username availability.");
      return;
    }
    if (available === false) {
      setSaving(false);
      setError("That username is already taken.");
      return;
    }
    const { error: insErr } = await supabase.from("bio_pages").insert({
      user_id: user.id,
      username: uname,
      bio_text: bioText.trim() || null,
      display_name: displayName.trim() || null,
      folder_id: folderId === NO_FOLDER ? null : folderId,
    });
    setSaving(false);
    if (insErr) {
      setError(insErr.message || "Failed to create bio page");
      return;
    }
    toast.success("Bio page created");
    setUsername("");
    setBioText("");
    setDisplayName("");
    setFolderId(NO_FOLDER);
    setOpen(false);
    onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={disabled}>
          <Plus className="mr-1.5 h-4 w-4" /> Create new bio page
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New bio page</DialogTitle>
          <DialogDescription>
            Choose a username; you can add links and details after.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="bp-username">Username</Label>
            <Input
              id="bp-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your-handle"
              maxLength={30}
              autoCapitalize="none"
              autoCorrect="off"
              autoFocus
            />
            <p className="text-xs text-muted-foreground">
              Public URL: <span className="font-medium text-foreground">/{username.trim() || "your-handle"}</span>
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bp-display-name">Display name (optional)</Label>
            <Input
              id="bp-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Falls back to your profile name"
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bp-bio">Bio description (optional)</Label>
            <Textarea
              id="bp-bio"
              rows={2}
              value={bioText}
              onChange={(e) => setBioText(e.target.value.slice(0, 160))}
              maxLength={160}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Folder</Label>
            <Select value={folderId} onValueChange={setFolderId}>
              <SelectTrigger>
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
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FolderMenu({
  folder,
  onChanged,
}: {
  folder: { id: string; name: string };
  onChanged: () => void;
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [name, setName] = useState(folder.name);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === folder.name) {
      setRenameOpen(false);
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("bio_folders")
      .update({ name: trimmed })
      .eq("id", folder.id);
    setSaving(false);
    if (error) {
      toast.error(error.message || "Failed to rename folder");
      return;
    }
    toast.success("Folder renamed");
    setRenameOpen(false);
    onChanged();
  };

  const remove = async () => {
    setDeleting(true);
    // Move contained bio pages to Uncategorized first, then delete folder.
    const { error: updErr } = await supabase
      .from("bio_pages")
      .update({ folder_id: null })
      .eq("folder_id", folder.id);
    if (updErr) {
      setDeleting(false);
      toast.error(updErr.message || "Failed to move bio pages");
      return;
    }
    const { error: delErr } = await supabase
      .from("bio_folders")
      .delete()
      .eq("id", folder.id);
    setDeleting(false);
    setDeleteOpen(false);
    if (delErr) {
      toast.error(delErr.message || "Failed to delete folder");
      return;
    }
    toast.success("Folder deleted");
    onChanged();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-label={`Manage folder ${folder.name}`}
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setName(folder.name);
              setRenameOpen(true);
            }}
          >
            <Pencil className="mr-2 h-4 w-4" /> Rename folder
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onSelect={(e) => {
              e.preventDefault();
              setDeleteOpen(true);
            }}
          >
            <Trash2 className="mr-2 h-4 w-4" /> Delete folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename folder</DialogTitle>
          </DialogHeader>
          <form onSubmit={rename} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`rename-${folder.id}`}>Folder name</Label>
              <Input
                id={`rename-${folder.id}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete folder "{folder.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Bio pages in this folder will move to the default folder, they will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void remove();
              }}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
