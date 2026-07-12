import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

// Reserved static routes are matched before this dynamic route, so /login,
// /signup, /dashboard, /forgot-password, /reset-password still work.
export const Route = createFileRoute("/$shortCode")({
  component: ShortCodeRedirect,
});

type Status = "loading" | "not-found";

function ShortCodeRedirect() {
  const { shortCode } = Route.useParams();
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const { data, error } = await supabase.rpc("get_link_for_redirect", {
        p_short_code: shortCode,
      });

      if (cancelled) return;

      const row = Array.isArray(data) ? data[0] : null;

      if (error || !row) {
        setStatus("not-found");
        return;
      }

      // Atomically increment click_count and insert a clicks row. MUST be
      // awaited before navigation — otherwise window.location.replace cancels
      // the in-flight fetch and the RPC never reaches Supabase (the original
      // bug: zero trace of log_click in Postgres logs).
      try {
        const { error: logError } = await supabase.rpc("log_click", {
          _short_code: shortCode,
          _user_agent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
          _referrer:
            typeof document !== "undefined" && document.referrer
              ? document.referrer
              : undefined,
        });
        if (logError) {
          console.error("[shortCode] log_click RPC failed:", logError);
        }
      } catch (err) {
        console.error("[shortCode] log_click threw:", err);
      }

      if (cancelled) return;

      // Full page navigation to an external URL.
      window.location.replace(row.original_url);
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
