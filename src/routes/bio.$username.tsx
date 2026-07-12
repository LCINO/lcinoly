import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BioPageView, type BioViewData, type BioViewLink } from "@/components/BioPageView";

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

type Row = BioViewData & {
  link_id: string | null;
  link_title: string | null;
  short_code: string | null;
  original_url: string | null;
  display_order: number | null;
  facebook_pixel_id: string | null;
  google_analytics_id: string | null;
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
  const [profile, setProfile] = useState<(BioViewData & { facebook_pixel_id: string | null; google_analytics_id: string | null }) | null>(null);
  const [links, setLinks] = useState<BioViewLink[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("get_bio_page", { _username: username });
      if (cancelled) return;
      const rows = (data ?? []) as Row[];
      if (error || rows.length === 0 || !rows[0].username) {
        setStatus("missing");
        return;
      }
      const first = rows[0];
      setProfile({
        display_name: first.display_name,
        avatar_url: first.avatar_url,
        bio_text: first.bio_text,
        username: first.username,
        theme_preset: first.theme_preset,
        background_color: first.background_color,
        gradient_color: first.gradient_color,
        background_image_url: first.background_image_url,
        text_color: first.text_color,
        font_family: first.font_family,
        display_template: first.display_template,
        show_cookie_consent: first.show_cookie_consent,
        show_adult_warning: first.show_adult_warning,
        show_verified_icon: first.show_verified_icon,
        show_share_button: first.show_share_button,
        facebook_pixel_id: first.facebook_pixel_id,
        google_analytics_id: first.google_analytics_id,
      });
      const linkRows = rows
        .filter((r) => r.short_code && r.link_id)
        .map((r) => ({
          short_code: r.short_code as string,
          title: r.link_title || domainOf(r.original_url),
          original_url: r.original_url ?? "",
        }));
      setLinks(linkRows);
      setStatus("ok");

      // Log the view (fire-and-forget)
      void supabase.rpc("log_bio_page_view", { _username: username });
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  // Inject Facebook Pixel + GA4 scripts only when IDs present
  useEffect(() => {
    if (!profile) return;
    const cleanups: Array<() => void> = [];

    const fbId = profile.facebook_pixel_id?.trim();
    if (fbId) {
      const s = document.createElement("script");
      s.id = "bio-fb-pixel";
      s.async = true;
      s.innerHTML = `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(fbId)});
fbq('track', 'PageView');`;
      document.head.appendChild(s);
      cleanups.push(() => s.remove());
    }

    const gaId = profile.google_analytics_id?.trim();
    if (gaId) {
      const s1 = document.createElement("script");
      s1.id = "bio-ga-loader";
      s1.async = true;
      s1.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(s1);
      const s2 = document.createElement("script");
      s2.id = "bio-ga-init";
      s2.innerHTML = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(gaId)});`;
      document.head.appendChild(s2);
      cleanups.push(() => {
        s1.remove();
        s2.remove();
      });
    }

    return () => {
      for (const c of cleanups) c();
    };
  }, [profile?.facebook_pixel_id, profile?.google_analytics_id]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === "missing" || !profile || links.length === 0) {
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

  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      <BioPageView profile={profile} links={links} />
      <p className="py-6 text-center text-[10px] uppercase tracking-widest opacity-40">
        Powered by <Link to="/" className="hover:opacity-80">Lcinoly</Link>
      </p>
    </div>
  );
}
