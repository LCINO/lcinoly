import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BioPageView, type BioViewData } from "@/components/BioPageView";
import type { BioBlock } from "@/lib/bio-blocks";
import { setBioHeaderHidden } from "@/lib/bio-chrome";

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

type ProfileRow = BioViewData & {
  facebook_pixel_id: string | null;
  google_analytics_id: string | null;
};

type BlockRow = {
  id: string;
  block_type: string;
  config: Record<string, unknown> | null;
  display_order: number;
  link_short_code: string | null;
  link_original_url: string | null;
  link_title: string | null;
};

function BioPage() {
  const { username } = Route.useParams();
  const [status, setStatus] = useState<"loading" | "ok" | "missing">("loading");
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [blocks, setBlocks] = useState<BioBlock[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: pageData, error: pageErr }, { data: blockData }] = await Promise.all([
        supabase.rpc("get_bio_page", { _username: username }),
        supabase.rpc("get_bio_page_blocks", { _username: username }),
      ]);
      if (cancelled) return;
      const rows = (pageData ?? []) as Array<BioViewData & { facebook_pixel_id: string | null; google_analytics_id: string | null }>;
      if (pageErr || rows.length === 0 || !rows[0].username) {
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
        show_header: (first as unknown as { show_header?: boolean }).show_header,
        show_footer: (first as unknown as { show_footer?: boolean }).show_footer,
        facebook_pixel_id: first.facebook_pixel_id,
        google_analytics_id: first.google_analytics_id,
      });

      const mapped: BioBlock[] = ((blockData ?? []) as BlockRow[]).map((r) => ({
        id: r.id,
        type: r.block_type as BioBlock["type"],
        config: (r.config ?? {}) as BioBlock["config"],
        display_order: r.display_order,
        link_short_code: r.link_short_code,
        link_original_url: r.link_original_url,
        link_title: r.link_title,
      }));
      setBlocks(mapped);
      setStatus("ok");

      // Log the view (fire-and-forget)
      void supabase.rpc("log_bio_page_view", { _username: username });
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  // Inject Facebook Pixel + GA4 scripts only when IDs present.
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

  const hideHeader = profile?.show_header === false;
  const hideFooter = profile?.show_footer === false;

  // Toggle the global Navbar visibility for this page only.
  useEffect(() => {
    setBioHeaderHidden(hideHeader);
    return () => setBioHeaderHidden(false);
  }, [hideHeader]);

  const minH = hideHeader ? "min-h-screen" : "min-h-[calc(100vh-3.5rem)]";

  if (status === "loading") {
    return (
      <div className={`flex ${minH} items-center justify-center`}>
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status === "missing" || !profile) {
    return (
      <div className={`flex ${minH} items-center justify-center px-4`}>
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
    <div className={`flex flex-col ${minH}`}>
      <div className="flex-1">
        <BioPageView profile={profile} blocks={blocks} />
      </div>
      {!hideFooter && (
        <p className="py-6 text-center text-[10px] uppercase tracking-widest opacity-40">
          Powered by <Link to="/" className="hover:opacity-80">Lcinoly</Link>
        </p>
      )}
    </div>
  );
}
