import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

// Reserved static routes are matched before this dynamic route, so /login,
// /signup, /dashboard, /forgot-password, /reset-password still work.
export const Route = createFileRoute("/$shortCode")({
  ssr: false,
  component: ShortCodeRedirect,
});

type Status = "loading" | "not-found";

function ShortCodeRedirect() {
  const { shortCode } = Route.useParams();
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const { data, error } = await supabase
        .from("links")
        .select("original_url, is_active, expires_at")
        .eq("short_code", shortCode)
        .maybeSingle();

      if (cancelled) return;

      const now = Date.now();
      const valid =
        !error &&
        data &&
        data.is_active === true &&
        (data.expires_at === null || new Date(data.expires_at).getTime() > now);

      if (!valid || !data) {
        setStatus("not-found");
        return;
      }

      // Fire-and-forget atomic increment; do not block redirect on it.
      supabase.rpc("increment_link_click", { _short_code: shortCode });

      // Full page navigation to an external URL.
      window.location.replace(data.original_url);
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [shortCode]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground">
          This link doesn't exist or has expired
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The short link you're looking for might have been removed, expired,
          or never existed.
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
