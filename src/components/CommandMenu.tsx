import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Link2, Plus, Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_GROUP, NAV_GROUPS } from "@/lib/nav";

type LinkHit = { id: string; short_code: string; original_url: string; click_count: number };

/** Header search box plus the ⌘K / Ctrl+K palette: jump to any page or link. */
export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<LinkHit[]>([]);
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    void supabase
      .from("links")
      .select("id, short_code, original_url, click_count")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (!cancelled) setLinks(data ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const go = (to: string) => {
    setOpen(false);
    void navigate({ to: to as "/dashboard" });
  };

  const groups = isAdmin ? [...NAV_GROUPS, ADMIN_GROUP] : NAV_GROUPS;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search links and pages"
        className="flex h-9 w-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground sm:w-64 sm:justify-start sm:px-3"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 text-left sm:block">Search links and pages</span>
        <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:block">
          ⌘K
        </kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        // Plain "contains" matching: fuzzy scoring ranked unrelated pages above exact slugs.
        filter={(value, search) =>
          value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0
        }
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <CommandInput placeholder="Type a link, address or page" />
        <CommandList>
          <CommandEmpty>Nothing matches that.</CommandEmpty>
          <CommandGroup heading="Actions">
            <CommandItem value="new link create shorten" onSelect={() => go("/dashboard/create")}>
              <Plus /> Create a new link
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Pages">
            {groups.flatMap((g) =>
              g.items.map((item) => (
                <CommandItem
                  key={item.to}
                  value={`page ${item.label}`}
                  onSelect={() => go(item.to)}
                >
                  <item.icon /> {item.label}
                </CommandItem>
              )),
            )}
          </CommandGroup>
          {links.length > 0 && (
            <CommandGroup heading="Links">
              {links.map((l) => (
                <CommandItem
                  key={l.id}
                  value={`${l.short_code} ${l.original_url} ${l.id}`}
                  onSelect={() => go(`/dashboard/links/${l.id}`)}
                >
                  <Link2 />
                  <span className="shrink-0 font-mono text-[13px]">/{l.short_code}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {l.original_url.replace(/^https?:\/\//, "")}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {l.click_count.toLocaleString()}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
