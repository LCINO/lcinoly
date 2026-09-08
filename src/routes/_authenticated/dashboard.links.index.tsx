import { createFileRoute, Link as RouterLink, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  Folder as FolderIcon,
  FolderPlus,
  Frame,
  Image as ImageIcon,
  Inbox,
  Link2,
  Loader2,
  Lock,
  MoreVertical,
  Pencil,
  Route as RouteIcon,
  Search,

  Share2,
  SlidersHorizontal,
  Tag as TagIcon,
  Target,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { ConversionSnippetDialog } from "@/components/ConversionSnippetDialog";
import { ShareLinkDialog } from "@/components/ShareLinkDialog";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { buildShortUrl } from "@/config/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { TagBadge, TagInput, tagColorClass } from "@/components/TagInput";
import { BulkImportDialog } from "@/components/BulkImportDialog";
import { DomainSelect } from "@/components/DomainSelect";
import { UtmSection } from "@/components/UtmSection";
import { OgSection } from "@/components/OgSection";
import { hasAnyUtm } from "@/lib/utm";
import { hasAnyOg, parseOverrides, serializeOverrides, type OgOverrides } from "@/lib/og";
import { useCustomDomains } from "@/hooks/use-custom-domains";
import { normalizeAlias, validateAlias } from "@/lib/short-code";
import { validateFbPixelId, validateGaMeasurementId } from "@/lib/retargeting";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useUncategorizedLabel } from "@/hooks/use-uncategorized-label";
import { UncategorizedRenameMenu } from "@/components/UncategorizedRenameMenu";

const linksSearchSchema = z.object({
  page: fallback(z.number().int(), 1).default(1),
});

export const Route = createFileRoute("/_authenticated/dashboard/links/")({
  validateSearch: zodValidator(linksSearchSchema),
  head: () => ({
    meta: [{ title: "Manage Links — Lcinoly" }],
  }),
  component: LinksPage,
});

const PAGE_SIZE = 15;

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
  has_redirect_rules: boolean | null;
  cloaking_enabled: boolean | null;


};

type LinkFolder = { id: string; name: string };

const NO_FOLDER = "__none__";
const ALL_FOLDERS = "__all__";
const ALL_DOMAINS = "__all__";
const DEFAULT_DOMAIN = "__default__";

type SortOrder =
  | "recent"
  | "oldest"
  | "most_clicked"
  | "least_clicked"
  | "expiring"
  | "alpha";

const LINK_SELECT_COLS =
  "id, short_code, original_url, title, is_active, click_count, created_at, favicon_url, expires_at, starts_at, tags, password_hash, backup_url_1, backup_url_2, fb_pixel_id, google_ads_id, ga_measurement_id, domain_id, track_conversions, folder_id, utm_source, utm_medium, utm_campaign, utm_term, utm_content, og_title, og_description, og_image_url, og_platform_overrides, has_redirect_rules, cloaking_enabled, redirect_type";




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

// Alias validation lives in @/lib/short-code (validateAlias).

const titleSchema = z.string().trim().max(200, "Title is too long");

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function LinksPage() {
  const { user } = useAuth();
  const { domains } = useCustomDomains();
  const { label: uncategorizedLabel } = useUncategorizedLabel("links");
  const search_ = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const currentPage = Math.max(1, Math.floor(search_.page || 1));
  const setPage = (page: number) => {
    navigate({
      search: (prev: { page: number }) => ({ ...prev, page: Math.max(1, page) }),
      replace: false,
    });
  };
  const resetPage = () => {
    if ((search_.page ?? 1) !== 1) {
      navigate({
        search: (prev: { page: number }) => ({ ...prev, page: 1 }),
        replace: true,
      });
    }
  };
  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.domain);
    return m;
  }, [domains]);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [folders, setFolders] = useState<LinkFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [tagFilter, setTagFilter] = useState<string[]>([]);

  // Advanced filter state (Filters dialog)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterFolder, setFilterFolder] = useState<string>(ALL_FOLDERS);
  const [filterDomain, setFilterDomain] = useState<string>(ALL_DOMAINS);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recent");
  const [flagPassword, setFlagPassword] = useState(false);
  const [flagBackups, setFlagBackups] = useState(false);
  const [flagTags, setFlagTags] = useState(false);

  
  const [deleting, setDeleting] = useState<LinkRow | null>(null);
  const [sharing, setSharing] = useState<LinkRow | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const activeFilterCount =
    (filterFolder !== ALL_FOLDERS ? 1 : 0) +
    (filterDomain !== ALL_DOMAINS ? 1 : 0) +
    (sortOrder !== "recent" ? 1 : 0) +
    (flagPassword ? 1 : 0) +
    (flagBackups ? 1 : 0) +
    (flagTags ? 1 : 0);

  const reloadFolders = async () => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from("link_folders")
      .select("id, name")
      .eq("user_id", user.id)
      .order("name", { ascending: true });
    setFolders((data ?? []) as LinkFolder[]);
  };

  const reloadLinks = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("links")
      .select(LINK_SELECT_COLS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (!error) setLinks((data ?? []) as unknown as LinkRow[]);
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const [{ data, error }, { data: fs }] = await Promise.all([
        supabase
          .from("links")
          .select(LINK_SELECT_COLS)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
        (supabase as any)
          .from("link_folders")
          .select("id, name")
          .eq("user_id", user.id)
          .order("name", { ascending: true }),
      ]);
      if (cancelled) return;
      if (error) toast.error("Failed to load links");
      else setLinks((data ?? []) as unknown as LinkRow[]);
      setFolders((fs ?? []) as LinkFolder[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const availableTags = useMemo(() => {
    const s = new Set<string>();
    for (const l of links) for (const t of l.tags ?? []) s.add(t);
    return Array.from(s).sort();
  }, [links]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filteredList = links.filter((l) => {
      if (statusFilter === "active" && !l.is_active) return false;
      if (statusFilter === "disabled" && l.is_active) return false;
      if (tagFilter.length > 0) {
        const rowTags = l.tags ?? [];
        if (!tagFilter.some((t) => rowTags.includes(t))) return false;
      }
      // Folder filter
      if (filterFolder === NO_FOLDER && l.folder_id) return false;
      if (filterFolder !== ALL_FOLDERS && filterFolder !== NO_FOLDER && l.folder_id !== filterFolder) return false;
      // Domain filter
      if (filterDomain === DEFAULT_DOMAIN && l.domain_id) return false;
      if (filterDomain !== ALL_DOMAINS && filterDomain !== DEFAULT_DOMAIN && l.domain_id !== filterDomain) return false;
      // Attribute toggles
      if (flagPassword && !l.password_hash) return false;
      if (flagBackups && !((l.backup_url_1 && l.backup_url_1.trim()) || (l.backup_url_2 && l.backup_url_2.trim()))) return false;
      if (flagTags && (l.tags ?? []).length === 0) return false;
      if (!q) return true;
      return (
        l.short_code.toLowerCase().includes(q) ||
        l.original_url.toLowerCase().includes(q) ||
        (l.title ?? "").toLowerCase().includes(q) ||
        (l.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });

    const sorted = [...filteredList];
    switch (sortOrder) {
      case "recent":
        sorted.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
        break;
      case "oldest":
        sorted.sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at));
        break;
      case "most_clicked":
        sorted.sort((a, b) => b.click_count - a.click_count);
        break;
      case "least_clicked":
        sorted.sort((a, b) => a.click_count - b.click_count);
        break;
      case "expiring": {
        const future = (r: LinkRow) =>
          r.expires_at ? +new Date(r.expires_at) : Number.POSITIVE_INFINITY;
        sorted.sort((a, b) => future(a) - future(b));
        break;
      }
      case "alpha":
        sorted.sort((a, b) =>
          (a.title || a.short_code).localeCompare(b.title || b.short_code),
        );
        break;
    }
    return sorted;
  }, [links, search, statusFilter, tagFilter, filterFolder, filterDomain, sortOrder, flagPassword, flagBackups, flagTags]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  // If filters/search shrink results so the current page is empty, snap to 1.
  useEffect(() => {
    if (currentPage > totalPages) resetPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalPages]);

  // Any filter/search/folder/sort change → back to page 1.
  useEffect(() => {
    resetPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, tagFilter, filterFolder, filterDomain, sortOrder, flagPassword, flagBackups, flagTags]);


  const handleCopy = async (code: string, domainId: string | null) => {
    try {
      const domain = domainId ? domainNameById.get(domainId) ?? null : null;
      await navigator.clipboard.writeText(buildShortUrl(code, domain));
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleToggle = async (row: LinkRow) => {
    const next = !row.is_active;
    setLinks((prev) => prev.map((l) => (l.id === row.id ? { ...l, is_active: next } : l)));
    const { error } = await supabase
      .from("links")
      .update({ is_active: next, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) {
      setLinks((prev) => prev.map((l) => (l.id === row.id ? { ...l, is_active: !next } : l)));
      toast.error("Failed to update status");
    } else {
      toast.success(next ? "Link enabled" : "Link disabled");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const id = deleting.id;
    const { error } = await supabase.from("links").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete link");
    } else {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      toast.success("Link deleted");
    }
    setDeleting(null);
  };

  const pageIds = useMemo(() => paged.map((l) => l.id), [paged]);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someSelected = !allSelected && pageIds.some((id) => selectedIds.has(id));

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) pageIds.forEach((id) => next.add(id));
      else pageIds.forEach((id) => next.delete(id));
      return next;
    });
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleBulkSetActive = async (active: boolean) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("links")
      .update({ is_active: active, updated_at: new Date().toISOString() })
      .in("id", ids);
    if (error) {
      toast.error("Failed to update links");
      return;
    }
    setLinks((prev) => prev.map((l) => (selectedIds.has(l.id) ? { ...l, is_active: active } : l)));
    toast.success(`${ids.length} link${ids.length === 1 ? "" : "s"} ${active ? "enabled" : "disabled"}`);
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const { error } = await supabase.from("links").delete().in("id", ids);
    if (error) {
      toast.error("Failed to delete links");
    } else {
      setLinks((prev) => prev.filter((l) => !selectedIds.has(l.id)));
      toast.success(`${ids.length} link${ids.length === 1 ? "" : "s"} deleted`);
      clearSelection();
    }
    setBulkDeleteOpen(false);
  };

  const handleBulkMoveToFolder = async (targetFolderId: string | null) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("links")
      .update({ folder_id: targetFolderId, updated_at: new Date().toISOString() })
      .in("id", ids);
    if (error) {
      toast.error("Failed to move links");
      return;
    }
    setLinks((prev) =>
      prev.map((l) => (selectedIds.has(l.id) ? { ...l, folder_id: targetFolderId } : l)),
    );
    const name = targetFolderId
      ? folders.find((f) => f.id === targetFolderId)?.name ?? "folder"
      : uncategorizedLabel;
    toast.success(`${ids.length} link${ids.length === 1 ? "" : "s"} moved to ${name}`);
  };

  return (
    <>
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Your Links</h2>
          <p className="text-sm text-muted-foreground">Manage all your short links.</p>
        </div>
        <div className="flex items-center gap-2">
          <NewFolderDialog onCreated={() => void reloadFolders()} />
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Import CSV
          </Button>
          <Button asChild>
            <RouterLink to="/dashboard/create">Create new</RouterLink>
          </Button>
        </div>
      </div>

      {/* Folder rail — pill row, indigo-accented active state */}
      <FolderRail
        folders={folders}
        active={filterFolder}
        uncategorizedLabel={uncategorizedLabel}
        onChange={setFilterFolder}
        onFolderChanged={async () => {
          await reloadFolders();
          await reloadLinks();
        }}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {filtered.length > 0 && (
          <label className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg border border-slate-600/70 bg-slate-700/60 px-3 text-xs text-slate-100 shadow-sm">
            <Checkbox
              checked={allSelected ? true : someSelected ? "indeterminate" : false}
              onCheckedChange={(v) => toggleSelectAll(v === true)}
              aria-label="Select all links"
              disabled={pageIds.length === 0}
            />
            <span className="font-medium">
              {selectedIds.size > 0
                ? `${selectedIds.size} selected`
                : `Select all (${paged.length} on this page)`}
            </span>
          </label>
        )}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by short code, URL, or title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pl-9 rounded-lg border-border/60 bg-card"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
          <SelectTrigger className="h-11 rounded-lg border-border/60 bg-card sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="h-11 rounded-lg border-border/60 bg-card sm:w-auto"
              disabled={availableTags.length === 0}
            >
              <TagIcon className="mr-2 h-4 w-4" />
              Tags
              {tagFilter.length > 0 && (
                <Badge variant="secondary" className="ml-2 px-1.5">
                  {tagFilter.length}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-2">
            {availableTags.length === 0 ? (
              <p className="p-2 text-xs text-muted-foreground">No tags yet.</p>
            ) : (
              <div className="space-y-1">
                {availableTags.map((t) => {
                  const checked = tagFilter.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-muted ${
                        checked ? "bg-muted" : ""
                      }`}
                      onClick={() =>
                        setTagFilter((prev) =>
                          prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
                        )
                      }
                    >
                      <TagBadge tag={t} />
                      <span className="text-xs text-muted-foreground">
                        {checked ? "✓" : ""}
                      </span>
                    </button>
                  );
                })}
                {tagFilter.length > 0 && (
                  <button
                    type="button"
                    className="mt-1 w-full rounded px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted"
                    onClick={() => setTagFilter([])}
                  >
                    Clear all
                  </button>
                )}
              </div>
            )}
          </PopoverContent>
        </Popover>
        <Button
          variant="outline"
          className="relative h-11 rounded-lg border-border/60 bg-card sm:w-auto"
          onClick={() => setFiltersOpen(true)}
        >
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-2 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </div>

      {tagFilter.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Filtering by:</span>
          {tagFilter.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter((prev) => prev.filter((x) => x !== t))}
              className="inline-flex items-center gap-1"
            >
              <TagBadge tag={t} />
              <X className="h-3 w-3 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}


      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2">
          <span className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{selectedIds.size}</span> selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline">
                  <FolderIcon className="mr-1.5 h-3.5 w-3.5" />
                  Move to folder
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56 p-1">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={() => handleBulkMoveToFolder(null)}
                >
                  <Inbox className="h-3.5 w-3.5 text-muted-foreground" />
                  {uncategorizedLabel}
                </button>
                {folders.length === 0 ? (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">
                    No folders yet.
                  </p>
                ) : (
                  folders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
                      onClick={() => handleBulkMoveToFolder(f.id)}
                    >
                      <FolderIcon className="h-3.5 w-3.5 text-muted-foreground" />
                      {f.name}
                    </button>
                  ))
                )}
              </PopoverContent>
            </Popover>
            <Button size="sm" variant="outline" onClick={() => handleBulkSetActive(true)}>
              Enable
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkSetActive(false)}>
              Disable
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:text-destructive"
              onClick={() => setBulkDeleteOpen(true)}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete
            </Button>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-border/60 bg-card p-4 shadow-lg shadow-black/20"
            >
              <div className="flex items-start gap-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                  <div className="flex gap-2 pt-1">
                    <Skeleton className="h-5 w-16" />
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-14" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-card py-16 shadow-lg shadow-black/20">
          <div className="flex flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Inbox className="h-6 w-6 text-muted-foreground" />
            </div>
            {links.length === 0 ? (
              <>
                <p className="font-medium">You haven't created any links yet</p>
                <Button asChild size="sm" className="mt-4">
                  <RouterLink to="/dashboard/create">Create your first link</RouterLink>
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No links match your filters</p>
            )}
          </div>
        </div>
      ) : (
        <>
        <div className="space-y-3" id="links-list-top">
          {paged.map((l) => {
            const linkDomain = l.domain_id
              ? domainNameById.get(l.domain_id) ?? null
              : null;
            const shortUrl = buildShortUrl(l.short_code, linkDomain);
            const folder = l.folder_id ? folders.find((f) => f.id === l.folder_id) : null;
            const backupCount = [l.backup_url_1, l.backup_url_2].filter(
              (u) => u && u.trim().length > 0,
            ).length;
            const selected = selectedIds.has(l.id);
            return (
              <LinkCard
                key={l.id}
                link={l}
                shortUrl={shortUrl}
                folder={folder ?? null}
                domainLabel={
                  l.domain_id
                    ? domainNameById.get(l.domain_id) ?? "Custom domain"
                    : "Default"
                }
                backupCount={backupCount}
                selected={selected}
                onSelect={(v) => toggleSelectOne(l.id, v)}
                onCopy={() => handleCopy(l.short_code, l.domain_id)}
                onShare={() => setSharing(l)}
                onToggle={() => handleToggle(l)}
                onDelete={() => setDeleting(l)}
              />
            );
          })}
        </div>
        {filtered.length > PAGE_SIZE && (
          <LinksPagination
            page={safePage}
            totalPages={totalPages}
            onChange={(p) => {
              setPage(p);
              const el = document.getElementById("links-list-top");
              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              else window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}
        </>
      )}



      <ShareLinkDialog
        open={!!sharing}
        onOpenChange={(o) => !o && setSharing(null)}
        shortUrl={
          sharing
            ? buildShortUrl(
                sharing.short_code,
                sharing.domain_id ? domainNameById.get(sharing.domain_id) ?? null : null,
              )
            : ""
        }
        title={sharing?.title ?? null}
        filenameBase={sharing?.short_code ?? "link"}
      />


      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this link?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this link? This action cannot be undone and the short link will stop working immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedIds.size} link{selectedIds.size === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The selected short links will stop working immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>

    <FiltersDialog
      open={filtersOpen}
      onOpenChange={setFiltersOpen}
      folders={folders}
      domains={domains}
      filterFolder={filterFolder}
      setFilterFolder={setFilterFolder}
      filterDomain={filterDomain}
      setFilterDomain={setFilterDomain}
      sortOrder={sortOrder}
      setSortOrder={setSortOrder}
      flagPassword={flagPassword}
      setFlagPassword={setFlagPassword}
      flagBackups={flagBackups}
      setFlagBackups={setFlagBackups}
      flagTags={flagTags}
      setFlagTags={setFlagTags}
    />

    {user && (
      <BulkImportDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        userId={user.id}
        onImported={reloadLinks}
      />
    )}
    </>
  );
}

function LinkCard({
  link: l,
  shortUrl,
  folder,
  domainLabel,
  backupCount,
  selected,
  onSelect,
  onCopy,
  onShare,
  onToggle,
  onDelete,
}: {
  link: LinkRow;
  shortUrl: string;
  folder: LinkFolder | null;
  domainLabel: string;
  backupCount: number;
  selected: boolean;
  onSelect: (v: boolean) => void;
  onCopy: () => void;
  onShare: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const expired = l.expires_at && new Date(l.expires_at).getTime() <= Date.now();
  const scheduled = l.starts_at && new Date(l.starts_at).getTime() > Date.now();
  const hasUtm = hasAnyUtm(l);
  const hasOg = hasAnyOg(l);
  const hasPixel = !!(l.fb_pixel_id || l.ga_measurement_id);
  const tags = l.tags ?? [];
  const visibleTags = tags.slice(0, 2);
  const overflowTags = tags.slice(2);

  // Single Chip primitive — every badge/indicator on the card uses this so
  // heights and vertical alignment are guaranteed consistent by construction.
  const Chip = ({
    tone,
    children,
    title,
  }: {
    tone?: string;
    children: React.ReactNode;
    title?: string;
  }) => (
    <span
      title={title}
      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium leading-none ${
        tone ?? "border-border/60 bg-muted/60 text-muted-foreground"
      }`}
    >
      {children}
    </span>
  );

  // Icon-only variant — same height, square footprint.
  const IconChip = ({
    label,
    icon: Icon,
    tone,
  }: {
    label: string;
    icon: typeof Link2;
    tone: string;
  }) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${tone}`}
          aria-label={label}
        >
          <Icon className="h-3 w-3" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );

  const statusChip = expired ? (
    <Chip tone="border-destructive/40 bg-destructive/10 text-destructive">Expired</Chip>
  ) : scheduled ? (
    <Chip tone="border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-300">Scheduled</Chip>
  ) : l.is_active ? (
    <Chip tone="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">Active</Chip>
  ) : (
    <Chip tone="border-border/60 bg-muted text-muted-foreground">Disabled</Chip>
  );

  return (
    <TooltipProvider delayDuration={150}>
    <div
      className={`group premium-card p-4 ${
        selected ? "!border-primary/60 ring-1 ring-primary/40" : ""
      }`}
      data-state={selected ? "selected" : undefined}
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="flex shrink-0 items-center self-stretch pl-1 pr-1">
          <Checkbox
            checked={selected}
            onCheckedChange={(v) => onSelect(v === true)}
            aria-label="Select link"
            className="border-primary/60 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
          />
        </div>

        <div className="flex min-w-0 flex-1 items-start gap-3">
        {l.favicon_url ? (
          <img
            src={l.favicon_url}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-md bg-muted p-1"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
            }}
          />
        ) : (
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-muted">
            <Link2 className="h-4 w-4 text-muted-foreground" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          {/* Title / short link / created date */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <a
              href={shortUrl}
              target="_blank"
              rel="noreferrer"
              className="truncate font-medium text-primary hover:underline"
            >
              {shortUrl}
            </a>
            {l.password_hash && (
              <Lock
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-label="Password protected"
              />
            )}
            {l.has_redirect_rules && (
              <RouteIcon
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-label="Has custom redirect rules"
              />
            )}
            {l.cloaking_enabled && (
              <Frame
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-label="Cloaked redirect"
              />
            )}


            {l.title?.trim() && (
              <span className="truncate text-sm text-muted-foreground">
                · {l.title}
              </span>
            )}
            <span className="text-xs text-muted-foreground">
              · {formatDate(l.created_at)}
            </span>
          </div>

          {/* Original URL */}
          <p
            className="mt-0.5 truncate text-xs text-muted-foreground"
            title={l.original_url}
          >
            {l.original_url}
          </p>


          {/* At-a-glance chip row + actions — chips left, action icons right, same row when possible */}
          <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {statusChip}
            {(l as unknown as { redirect_type?: string }).redirect_type === "301" && (
              <Chip tone="border-primary/30 bg-primary/10 text-primary">301</Chip>
            )}
            <Chip>{domainLabel}</Chip>
            <Chip
              tone="border-indigo-500/35 bg-indigo-500/20 text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-400/25 dark:text-indigo-200"
              title={`${l.click_count} ${l.click_count === 1 ? "click" : "clicks"}`}
            >
              <BarChart3 className="h-3 w-3" />
              {l.click_count} {l.click_count === 1 ? "click" : "clicks"}
            </Chip>

            {visibleTags.map((t) => (
              <Chip key={t} tone={tagColorClass(t)}>
                {t}
              </Chip>
            ))}
            {overflowTags.length > 0 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Chip>+{overflowTags.length}</Chip>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <div className="flex flex-wrap gap-1">
                    {overflowTags.map((t) => (
                      <Chip key={t} tone={tagColorClass(t)}>
                        {t}
                      </Chip>
                    ))}
                  </div>
                </TooltipContent>
              </Tooltip>
            )}

            {folder && (
              <IconChip
                label={`Folder: ${folder.name}`}
                icon={FolderIcon}
                tone="border-primary/30 bg-primary/10 text-primary"
              />
            )}
            {hasUtm && (
              <IconChip
                label="UTM parameters set"
                icon={Link2}
                tone="border-emerald-500/30 bg-emerald-500/10 text-emerald-500 dark:text-emerald-300"
              />
            )}
            {hasPixel && (
              <IconChip
                label="Retargeting pixel configured"
                icon={Target}
                tone="border-indigo-500/30 bg-indigo-500/15 text-indigo-500 dark:text-indigo-300"
              />
            )}
            {hasOg && (
              <IconChip
                label="Social preview customized"
                icon={ImageIcon}
                tone="border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-500 dark:text-fuchsia-300"
              />
            )}
            {backupCount > 0 && (
              <IconChip
                label={`${backupCount} backup URL${backupCount === 1 ? "" : "s"}`}
                icon={Link2}
                tone="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300"
              />
            )}
            </div>

            {/* Actions — same row as chips on wide cards, wraps below on narrow */}
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Button
                asChild
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                aria-label="View link details"
              >
                <RouterLink to="/dashboard/links/$linkId" params={{ linkId: l.id }}>
                  <Eye className="h-4 w-4" />
                </RouterLink>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={onCopy}
                aria-label="Copy short link"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={onShare}
                aria-label="Share link"
              >
                <Share2 className="h-4 w-4" />
              </Button>
              <Button
                asChild
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                aria-label="Edit link"
              >
                <RouterLink to="/dashboard/links/$linkId/edit" params={{ linkId: l.id }}>
                  <Pencil className="h-4 w-4" />
                </RouterLink>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={onToggle}
                aria-label={l.is_active ? "Disable link" : "Enable link"}
              >
                {l.is_active ? (
                  <ToggleRight className="h-4 w-4 text-green-600" />
                ) : (
                  <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={onDelete}
                aria-label="Delete link"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
    </TooltipProvider>
  );

}




// ─────────────────────────────────────────────────────────────────────────────
// Folder rail
// ─────────────────────────────────────────────────────────────────────────────

function FolderRail({
  folders,
  active,
  uncategorizedLabel,
  onChange,
  onFolderChanged,
}: {
  folders: LinkFolder[];
  active: string;
  uncategorizedLabel: string;
  onChange: (v: string) => void;
  onFolderChanged: () => void | Promise<void>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FolderPill
        label="All"
        active={active === ALL_FOLDERS}
        onClick={() => onChange(ALL_FOLDERS)}
      />
      <div className="flex items-center">
        <FolderPill
          label={uncategorizedLabel}
          active={active === NO_FOLDER}
          onClick={() => onChange(NO_FOLDER)}
        />
        <UncategorizedRenameMenu kind="links" />
      </div>
      {folders.map((f) => (
        <div key={f.id} className="flex items-center">
          <FolderPill
            label={f.name}
            active={active === f.id}
            withIcon
            onClick={() => onChange(f.id)}
          />
          <FolderMenu folder={f} onChanged={() => void onFolderChanged()} />
        </div>
      ))}
    </div>
  );
}

function FolderPill({
  label,
  active,
  withIcon,
  onClick,
}: {
  label: string;
  active: boolean;
  withIcon?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "border-primary/40 bg-primary/15 text-primary"
          : "border-border/60 bg-card text-muted-foreground hover:border-border hover:text-foreground"
      }`}
    >
      {withIcon && <FolderIcon className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}

function NewFolderDialog({ onCreated }: { onCreated: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    const { error } = await (supabase as any)
      .from("link_folders")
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
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <FolderPlus className="mr-1.5 h-4 w-4" /> New folder
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New folder</DialogTitle>
          <DialogDescription>Group related short links.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="link-folder-name">Folder name</Label>
            <Input
              id="link-folder-name"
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

function FolderMenu({
  folder,
  onChanged,
}: {
  folder: LinkFolder;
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
    const { error } = await (supabase as any)
      .from("link_folders")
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
    // Move contained links to Uncategorized first, then delete the folder.
    const { error: updErr } = await (supabase as any)
      .from("links")
      .update({ folder_id: null })
      .eq("folder_id", folder.id);
    if (updErr) {
      setDeleting(false);
      toast.error(updErr.message || "Failed to move links");
      return;
    }
    const { error: delErr } = await (supabase as any)
      .from("link_folders")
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
            className="h-6 w-6 text-muted-foreground"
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
              <Label htmlFor={`link-folder-rename-${folder.id}`}>
                Folder name
              </Label>
              <Input
                id={`link-folder-rename-${folder.id}`}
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
              Links in this folder will move to the default folder. They will
              not be deleted.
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

// ─────────────────────────────────────────────────────────────────────────────
// Filters dialog
// ─────────────────────────────────────────────────────────────────────────────

function FiltersDialog({
  open,
  onOpenChange,
  folders,
  domains,
  filterFolder,
  setFilterFolder,
  filterDomain,
  setFilterDomain,
  sortOrder,
  setSortOrder,
  flagPassword,
  setFlagPassword,
  flagBackups,
  setFlagBackups,
  flagTags,
  setFlagTags,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  folders: LinkFolder[];
  domains: { id: string; domain: string; verification_status: string }[];
  filterFolder: string;
  setFilterFolder: (v: string) => void;
  filterDomain: string;
  setFilterDomain: (v: string) => void;
  sortOrder: SortOrder;
  setSortOrder: (v: SortOrder) => void;
  flagPassword: boolean;
  setFlagPassword: (v: boolean) => void;
  flagBackups: boolean;
  setFlagBackups: (v: boolean) => void;
  flagTags: boolean;
  setFlagTags: (v: boolean) => void;
}) {
  const { label: uncategorizedLabel } = useUncategorizedLabel("links");
  const reset = () => {
    setFilterFolder(ALL_FOLDERS);
    setFilterDomain(ALL_DOMAINS);
    setSortOrder("recent");
    setFlagPassword(false);
    setFlagBackups(false);
    setFlagTags(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            Filters
          </DialogTitle>
          <DialogDescription>
            Refine which links appear in the table.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Sort / Order — indigo accent left border */}
          <section className="space-y-2 border-l-2 border-primary/60 pl-3">
            <Label>Sort by</Label>
            <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as SortOrder)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Recently created</SelectItem>
                <SelectItem value="oldest">Oldest</SelectItem>
                <SelectItem value="most_clicked">Most clicked</SelectItem>
                <SelectItem value="least_clicked">Least clicked</SelectItem>
                <SelectItem value="expiring">Expiring soon</SelectItem>
                <SelectItem value="alpha">Alphabetical</SelectItem>
              </SelectContent>
            </Select>
          </section>

          {/* Folder */}
          <section className="space-y-2 border-l-2 border-emerald-500/50 pl-3">
            <Label>Folder</Label>
            <Select value={filterFolder} onValueChange={setFilterFolder}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_FOLDERS}>All</SelectItem>
                <SelectItem value={NO_FOLDER}>{uncategorizedLabel}</SelectItem>
                {folders.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          {/* Domain */}
          <section className="space-y-2 border-l-2 border-amber-500/50 pl-3">
            <Label>Domain</Label>
            <Select value={filterDomain} onValueChange={setFilterDomain}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_DOMAINS}>All</SelectItem>
                <SelectItem value={DEFAULT_DOMAIN}>Default</SelectItem>
                {domains.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          {/* Attribute toggles */}
          <section className="space-y-3 border-l-2 border-sky-500/50 pl-3">
            <Label>Attributes</Label>
            <ToggleRow
              icon={<Lock className="h-4 w-4 text-muted-foreground" />}
              label="Has password protection"
              checked={flagPassword}
              onChange={setFlagPassword}
            />
            <ToggleRow
              icon={<Link2 className="h-4 w-4 text-muted-foreground" />}
              label="Has backup URLs"
              checked={flagBackups}
              onChange={setFlagBackups}
            />
            <ToggleRow
              icon={<TagIcon className="h-4 w-4 text-muted-foreground" />}
              label="Has tags"
              checked={flagTags}
              onChange={setFlagTags}
            />
          </section>
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button variant="ghost" size="sm" onClick={reset}>
            Reset
          </Button>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ToggleRow({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-card/40 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        {icon}
        <span>{label}</span>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

/**
 * Numbered pagination for the Links list. Shows Previous, up to 5 numbered
 * pages with ellipses when needed, and Next. Purely presentational — the
 * parent owns page state (via URL search params) and receives changes via
 * onChange.
 */
function LinksPagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const pages = pageNumbers(page, totalPages);
  const go = (e: React.MouseEvent, p: number) => {
    e.preventDefault();
    if (p < 1 || p > totalPages || p === page) return;
    onChange(p);
  };
  return (
    <Pagination className="pt-2">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            href="#"
            onClick={(e) => go(e, page - 1)}
            className={page <= 1 ? "pointer-events-none opacity-40" : "hover:bg-accent/40"}
            aria-disabled={page <= 1}
          />
        </PaginationItem>
        {pages.map((p, i) =>
          p === "…" ? (
            <PaginationItem key={`e-${i}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={p}>
              <PaginationLink
                href="#"
                isActive={p === page}
                onClick={(e) => go(e, p as number)}
                className={p === page ? "" : "hover:bg-accent/40"}
              >
                {p}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        <PaginationItem>
          <PaginationNext
            href="#"
            onClick={(e) => go(e, page + 1)}
            className={
              page >= totalPages ? "pointer-events-none opacity-40" : "hover:bg-accent/40"
            }
            aria-disabled={page >= totalPages}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("…");
  out.push(total);
  return out;
}
