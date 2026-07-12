import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ExternalLink, Contact } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BioPageCard } from "@/components/BioPageCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard/bio")({
  head: () => ({ meta: [{ title: "Bio Page — Lcinoly" }] }),
  component: BioPage,
});

function BioPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) setUsername(data?.username ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Contact className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Bio Page</h2>
            <p className="text-sm text-muted-foreground">
              Publish a public link-in-bio page with your curated short links.
            </p>
          </div>
        </div>
        {username && (
          <Button asChild variant="outline" size="sm">
            <a href={`/bio/${username}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Preview live page
            </a>
          </Button>
        )}
      </div>

      <BioPageCard />
    </div>
  );
}
