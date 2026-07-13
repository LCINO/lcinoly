import { createFileRoute, Link as RouterLink } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BioPageCard } from "@/components/BioPageCard";
import { BioSubscribersPanel } from "@/components/BioSubscribersPanel";
import { Button } from "@/components/ui/button";
import { buildBioUrl } from "@/lib/bio-url";

export const Route = createFileRoute("/_authenticated/dashboard/bio/$bioPageId")({
  head: () => ({ meta: [{ title: "Edit bio page — Lcinoly" }] }),
  component: BioEditPage,
});

type PreviewInfo = {
  username: string;
  domain: string | null;
  use_subdomain: boolean;
};

function BioEditPage() {
  const { bioPageId } = Route.useParams();
  const { user } = useAuth();
  const [preview, setPreview] = useState<PreviewInfo | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("bio_pages")
        .select("username, domain_id, use_subdomain, custom_domains(domain)")
        .eq("id", bioPageId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled || !data) return;
      const cd = (data as { custom_domains?: { domain: string } | { domain: string }[] | null })
        .custom_domains;
      const domain = Array.isArray(cd) ? (cd[0]?.domain ?? null) : (cd?.domain ?? null);
      setPreview({
        username: (data as { username: string }).username,
        domain,
        use_subdomain: !!(data as { use_subdomain?: boolean }).use_subdomain,
      });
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
        {preview && (
          <Button asChild variant="outline" size="sm">
            <a
              href={buildBioUrl(preview.username, preview.domain, preview.use_subdomain)}
              target="_blank"
              rel="noopener noreferrer"
            >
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
