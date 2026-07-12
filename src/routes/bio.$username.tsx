import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/bio/$username")({
  head: ({ params }) => ({
    meta: [
      { title: `@${params.username} — Bio` },
      { name: "description", content: `Links from @${params.username}` },
      { property: "og:title", content: `@${params.username}` },
      { property: "og:description", content: `Links from @${params.username}` },
    ],
  }),
  component: BioPage,
});

type Row = {
  display_name: string | null;
  avatar_url: string | null;
  bio_text: string | null;
  username: string | null;
  link_id: string | null;
  link_title: string | null;
  short_code: string | null;
  original_url: string | null;
  display_order: number | null;
};

function domainOf(url: string | null): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function BioPage() {
  const { username } = Route.useParams();
  const [status, setStatus] = useState<"loading" | "ok" | "missing">("loading");
  const [profile, setProfile] = useState<{
    display_name: string | null;
    avatar_url: string | null;
    bio_text: string | null;
    username: string;
  } | null>(null);
  const [links, setLinks] = useState<
    Array<{ short_code: string; title: string; original_url: string }>
  >([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_bio_page", { _username: username });
      if (cancelled) return;
      const rows = (data ?? []) as Row[];
      if (error || rows.length === 0) {
        setStatus("missing");
        return;
      }
      const first = rows[0];
      if (!first.username) {
        setStatus("missing");
        return;
      }
      setProfile({
        display_name: first.display_name,
        avatar_url: first.avatar_url,
        bio_text: first.bio_text,
        username: first.username,
      });
      const linkRows = rows
        .filter((r) => r.short_code && r.link_id)
        .map((r) => ({
          short_code: r.short_code as string,
          title: r.link_title || domainOf(r.original_url),
          original_url: r.original_url ?? "",
        }));
      if (linkRows.length === 0) {
        setStatus("missing");
        return;
      }
      setLinks(linkRows);
      setStatus("ok");
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === "missing" || !profile) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">This page doesn't exist</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The bio page you're looking for isn't available.
          </p>
          <div className="mt-6">
            <Button asChild>
              <Link to="/">Go to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const initial = (profile.display_name || profile.username || "?").slice(0, 1).toUpperCase();

  return (
    <div className="min-h-[calc(100vh-3.5rem)] px-4 py-10 sm:py-14">
      <div className="mx-auto w-full max-w-[480px] space-y-8">
        <div className="flex flex-col items-center text-center">
          <Avatar className="h-24 w-24 border border-border/60 shadow-sm">
            <AvatarImage src={profile.avatar_url ?? undefined} alt={profile.display_name ?? profile.username} />
            <AvatarFallback className="text-2xl">{initial}</AvatarFallback>
          </Avatar>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
            {profile.display_name || `@${profile.username}`}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">@{profile.username}</p>
          {profile.bio_text && (
            <p className="mt-3 text-sm text-foreground/80 whitespace-pre-line">{profile.bio_text}</p>
          )}
        </div>

        <ul className="space-y-3">
          {links.map((l) => (
            <li key={l.short_code}>
              <a
                href={`/${encodeURIComponent(l.short_code)}`}
                className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card px-5 py-4 text-center text-sm font-medium text-foreground shadow-sm transition hover:border-primary/60 hover:bg-primary/5 hover:shadow-md"
              >
                <span className="flex-1 truncate">{l.title}</span>
                <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
              </a>
            </li>
          ))}
        </ul>

        <p className="text-center text-xs text-muted-foreground">
          Powered by <Link to="/" className="underline underline-offset-2 hover:text-foreground">Lcinoly</Link>
        </p>
      </div>
    </div>
  );
}
