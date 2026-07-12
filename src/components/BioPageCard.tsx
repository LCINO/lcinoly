import { useEffect, useMemo, useState } from "react";
import { Link2, Loader2, GripVertical, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const USERNAME_RE = /^[a-z0-9-]{3,30}$/;
const BIO_MAX = 160;

type LinkRow = { id: string; title: string | null; short_code: string; original_url: string };
type BioLinkRow = { link_id: string; display_order: number };

export function BioPageCard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState("");
  const [initialUsername, setInitialUsername] = useState<string | null>(null);
  const [bioText, setBioText] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [links, setLinks] = useState<LinkRow[]>([]);
  const [selectedOrdered, setSelectedOrdered] = useState<string[]>([]); // link_ids in order
  const [savingBio, setSavingBio] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const previewUsername = username.trim() || "your-username";

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const [{ data: prof }, { data: linkRows }, { data: bio }] = await Promise.all([
        supabase.from("profiles").select("username, bio_text").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("links")
          .select("id, title, short_code, original_url")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("bio_links")
          .select("link_id, display_order")
          .eq("user_id", user.id)
          .order("display_order", { ascending: true }),
      ]);
      if (cancelled) return;
      setUsername(prof?.username ?? "");
      setInitialUsername(prof?.username ?? null);
      setBioText(prof?.bio_text ?? "");
      setLinks((linkRows ?? []) as LinkRow[]);
      setSelectedOrdered(((bio ?? []) as BioLinkRow[]).map((b) => b.link_id));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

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

  function onDragStart(idx: number) {
    setDragIndex(idx);
  }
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
  function onDragEnd() {
    setDragIndex(null);
  }

  async function saveProfileSection(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const uname = username.trim().toLowerCase();
    setUsernameError(null);

    if (uname) {
      if (!USERNAME_RE.test(uname)) {
        setUsernameError("3–30 chars, lowercase letters, numbers, hyphens only.");
        return;
      }
      if (uname !== initialUsername) {
        const { data: available, error: availErr } = await supabase.rpc("is_username_available", {
          _username: uname,
        });
        if (availErr) {
          toast.error("Could not check username availability");
          return;
        }
        if (available === false) {
          setUsernameError("That username is already taken.");
          return;
        }
      }
    }

    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          user_id: user.id,
          username: uname || null,
          bio_text: bioText.trim() ? bioText.trim() : null,
        },
        { onConflict: "user_id" },
      );
    setSavingProfile(false);
    if (error) {
      toast.error(error.message || "Failed to save");
      return;
    }
    setInitialUsername(uname || null);
    setUsername(uname);
    toast.success("Bio page details saved");
  }

  async function saveBioLinks() {
    if (!user) return;
    setSavingBio(true);
    // Simplest reliable strategy: replace all rows for this user.
    const { error: delErr } = await supabase.from("bio_links").delete().eq("user_id", user.id);
    if (delErr) {
      setSavingBio(false);
      toast.error(delErr.message || "Failed to save bio links");
      return;
    }
    if (orderedSelected.length > 0) {
      const rows = orderedSelected.map((link_id, idx) => ({
        user_id: user.id,
        link_id,
        display_order: idx,
      }));
      const { error: insErr } = await supabase.from("bio_links").insert(rows);
      if (insErr) {
        setSavingBio(false);
        toast.error(insErr.message || "Failed to save bio links");
        return;
      }
    }
    setSavingBio(false);
    toast.success("Bio page updated");
  }

  return (
    <Card className="rounded-xl border-border/60 shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Bio Page</CardTitle>
        </div>
        <CardDescription>
          Publish a public "link in bio" page with your curated short links.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <form onSubmit={saveProfileSection} noValidate className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your-handle"
              maxLength={30}
              disabled={loading}
              aria-invalid={!!usernameError}
              autoCapitalize="none"
              autoCorrect="off"
            />
            <p className="text-xs text-muted-foreground break-all">
              Your public page: <span className="font-medium text-foreground">{origin}/bio/{previewUsername}</span>
            </p>
            {usernameError && <p className="text-sm text-destructive">{usernameError}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="bio_text">Bio description</Label>
            <Textarea
              id="bio_text"
              value={bioText}
              onChange={(e) => setBioText(e.target.value.slice(0, BIO_MAX))}
              placeholder="A short line about you (optional)"
              rows={2}
              maxLength={BIO_MAX}
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground text-right">
              {bioText.length}/{BIO_MAX}
            </p>
          </div>
          <Button type="submit" disabled={loading || savingProfile}>
            {savingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save username
          </Button>
        </form>

        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Links on your bio page</h3>
            <p className="text-xs text-muted-foreground">
              Pick which active links appear, then drag to reorder.
            </p>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading links…
            </div>
          ) : links.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You don't have any active links yet.
            </p>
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
                        className={`flex items-center gap-2 rounded-md border border-border/60 bg-card px-2.5 py-2 ${
                          dragIndex === idx ? "opacity-60" : ""
                        }`}
                      >
                        <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab shrink-0" />
                        <Checkbox
                          checked
                          onCheckedChange={() => toggleLink(id, false)}
                          aria-label="Remove from bio page"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {l.title || l.original_url}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">/{l.short_code}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {unselected.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Available links
                  </p>
                  <ul className="space-y-1.5">
                    {unselected.map((l) => (
                      <li
                        key={l.id}
                        className="flex items-center gap-2 rounded-md border border-border/40 px-2.5 py-2"
                      >
                        <span className="h-4 w-4 shrink-0" />
                        <Checkbox
                          checked={false}
                          onCheckedChange={(v) => toggleLink(l.id, v === true)}
                          aria-label="Add to bio page"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {l.title || l.original_url}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">/{l.short_code}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button onClick={saveBioLinks} disabled={savingBio}>
                {savingBio ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Check className="mr-2 h-4 w-4" />
                )}
                Save bio page
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
