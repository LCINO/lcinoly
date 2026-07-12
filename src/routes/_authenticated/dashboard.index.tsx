import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { buildShortUrl } from "@/config/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/dashboard/")({
  head: () => ({
    meta: [{ title: "Dashboard — Lcinoly" }],
  }),
  component: DashboardPage,
});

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

const aliasSchema = z
  .string()
  .trim()
  .min(3, "Alias must be at least 3 characters")
  .max(32, "Alias must be at most 32 characters")
  .regex(/^[a-zA-Z0-9-]+$/, "Only letters, numbers, and hyphens allowed");

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateShortCode(length = 6): string {
  let out = "";
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    out += ALPHABET[array[i] % ALPHABET.length];
  }
  return out;
}

type LinkRow = {
  id: string;
  short_code: string;
  original_url: string;
  created_at: string;
};

function DashboardPage() {
  const { user } = useAuth();
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState<LinkRow | null>(null);
  const [links, setLinks] = useState<LinkRow[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(true);

  const fetchLinks = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("links")
      .select("id, short_code, original_url, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) {
      toast.error("Failed to load your links");
    } else {
      setLinks(data ?? []);
    }
    setLoadingLinks(false);
  };

  useEffect(() => {
    fetchLinks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildShortUrl(code));
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUrlError(null);
    setAliasError(null);

    const parsedUrl = urlSchema.safeParse(url);
    if (!parsedUrl.success) {
      setUrlError(parsedUrl.error.issues[0].message);
      return;
    }

    let shortCode: string;
    const isCustom = alias.trim().length > 0;

    if (isCustom) {
      const parsedAlias = aliasSchema.safeParse(alias);
      if (!parsedAlias.success) {
        setAliasError(parsedAlias.error.issues[0].message);
        return;
      }
      shortCode = parsedAlias.data;

      const { data: existing, error: checkErr } = await supabase
        .from("links")
        .select("id")
        .eq("short_code", shortCode)
        .maybeSingle();
      if (checkErr) {
        toast.error("Could not verify alias availability");
        return;
      }
      if (existing) {
        setAliasError("This alias is already in use, please choose another.");
        return;
      }
    } else {
      // Retry a few times in the (very unlikely) case of a random collision
      let attempts = 0;
      let candidate = generateShortCode();
      while (attempts < 5) {
        const { data: existing } = await supabase
          .from("links")
          .select("id")
          .eq("short_code", candidate)
          .maybeSingle();
        if (!existing) break;
        candidate = generateShortCode();
        attempts++;
      }
      shortCode = candidate;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from("links")
      .insert({
        user_id: user.id,
        original_url: parsedUrl.data,
        short_code: shortCode,
        custom_alias: isCustom,
        is_active: true,
        click_count: 0,
      })
      .select("id, short_code, original_url, created_at")
      .single();
    setSubmitting(false);

    if (error || !data) {
      if (error?.code === "23505") {
        setAliasError("This alias is already in use, please choose another.");
      } else {
        toast.error(error?.message ?? "Failed to create short link");
      }
      return;
    }

    setLastCreated(data);
    setUrl("");
    setAlias("");
    toast.success("Short link created");
    setLinks((prev) => [data, ...prev]);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Create a short link</CardTitle>
          <CardDescription>
            Paste a long URL and optionally pick a custom alias.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="long-url">Long URL</Label>
              <Input
                id="long-url"
                type="url"
                placeholder="https://example.com/very/long/path"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-invalid={!!urlError}
              />
              {urlError && (
                <p className="text-sm text-destructive">{urlError}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="alias">Custom alias (optional)</Label>
              <Input
                id="alias"
                type="text"
                placeholder="my-link"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                aria-invalid={!!aliasError}
              />
              {aliasError && (
                <p className="text-sm text-destructive">{aliasError}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Leave blank to auto-generate. Letters, numbers, hyphens only.
              </p>
            </div>

            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating…
                </>
              ) : (
                "Create Short Link"
              )}
            </Button>
          </form>

          {lastCreated && (
            <div className="mt-6 rounded-md border bg-muted/40 p-4">
              <p className="text-sm text-muted-foreground">Your short link</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <a
                  href={buildShortUrl(lastCreated.short_code)}
                  className="truncate font-medium text-primary hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  {buildShortUrl(lastCreated.short_code)}
                </a>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy(lastCreated.short_code)}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle>Your links</CardTitle>
            <CardDescription>Most recently created.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <RouterLink to="/dashboard/analytics">Analytics</RouterLink>
            </Button>
            <Button asChild variant="outline" size="sm">
              <RouterLink to="/dashboard/links">Manage all</RouterLink>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loadingLinks ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          ) : links.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No links yet. Create your first one above.
            </p>
          ) : (
            <ul className="divide-y">
              {links.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={buildShortUrl(l.short_code)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {buildShortUrl(l.short_code)}
                    </a>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.original_url}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCopy(l.short_code)}
                    aria-label="Copy short link"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
