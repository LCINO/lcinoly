import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Copy, Loader2 } from "lucide-react";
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

export const Route = createFileRoute("/_authenticated/dashboard/create")({
  head: () => ({ meta: [{ title: "Create Link — Lcinoly" }] }),
  component: CreateLinkPage,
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

function CreateLinkPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastCreated, setLastCreated] = useState<LinkRow | null>(null);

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
    toast.success("Short link created");
    // Redirect back to dashboard after a brief moment so the user can see success
    setTimeout(() => {
      navigate({ to: "/dashboard" });
    }, 900);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Create a link</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste a long URL and optionally pick a custom alias.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/dashboard" })}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Short link details</CardTitle>
          <CardDescription>Enter a destination URL to shorten.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="long-url">Long URL</Label>
              <Input
                id="long-url"
                type="url"
                placeholder="https://example.com/very/long/path"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                aria-invalid={!!urlError}
                className="h-11 rounded-lg"
              />
              {urlError && <p className="text-sm text-destructive">{urlError}</p>}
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
                className="h-11 rounded-lg"
              />
              {aliasError && <p className="text-sm text-destructive">{aliasError}</p>}
              <p className="text-xs text-muted-foreground">
                Leave blank to auto-generate. Letters, numbers, hyphens only.
              </p>
            </div>

            <Button type="submit" disabled={submitting} className="h-11">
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
            <div className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Your short link
              </p>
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
              <p className="mt-2 text-xs text-muted-foreground">
                Redirecting you to the dashboard…
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
