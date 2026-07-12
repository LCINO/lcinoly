import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BioPageCard } from "@/components/BioPageCard";
import { BioSubscribersPanel } from "@/components/BioSubscribersPanel";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard/bio/$bioPageId")({
  head: () => ({ meta: [{ title: "Edit bio page — Lcinoly" }] }),
  component: BioEditPage,
});

function BioEditPage() {
  const { bioPageId } = Route.useParams();
  const { user } = useAuth();
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("bio_pages")
        .select("username")
        .eq("id", bioPageId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) setUsername(data?.username ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, bioPageId]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <RouterLink to="/dashboard/bio">
            <ArrowLeft className="mr-2 h-4 w-4" />
            All bio pages
          </RouterLink>
        </Button>
        {username && (
          <Button asChild variant="outline" size="sm">
            <a href={`/${username}`} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Preview live page
            </a>
          </Button>
        )}
      </div>

      <BioPageCard bioPageId={bioPageId} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
        <BioSubscribersPanel bioPageId={bioPageId} />
      </div>

    </div>
  );
}
