import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";
import { formatRetryAfter } from "@/lib/format-duration";
import { Button } from "@/components/ui/button";

// Reserved static routes are matched before this dynamic route, so /login,
// /signup, /dashboard, /forgot-password, /reset-password still work.
export const Route = createFileRoute("/$shortCode")({
  component: ShortCodeRedirect,
});

type Status = "loading" | "not-found" | "rate-limited";

function getClientKey(): string | undefined {
  try {
    const KEY = "lcinoly_cid";
    let v = window.localStorage.getItem(KEY);
    if (!v) {
      v = crypto.randomUUID();
      window.localStorage.setItem(KEY, v);
    }
    return v;
  } catch {
    return undefined;
  }
}

async function hashKey(key: string): Promise<string> {
  const bytes = new TextEncoder().encode(key);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function ShortCodeRedirect() {
  const { shortCode } = Route.useParams();
  const [status, setStatus] = useState<Status>("loading");
  const [retryAfter, setRetryAfter] = useState<number | null>(null);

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

      // Compute a stable client key hash for rate limiting.
      let ipHash: string | undefined;
      const clientKey = getClientKey();
      if (clientKey) {
        try {
          ipHash = await hashKey(clientKey);
        } catch {
          ipHash = undefined;
        }
      }
      if (cancelled) return;

      // Rate limit: thresholds come from rate_limit_settings (admin-adjustable).
      if (ipHash) {
        const rlSetting = await getRateLimitSetting("redirect");
        if (cancelled) return;
        const { data: allowed } = await supabase.rpc("check_redirect_rate_limit", {
          _ip_hash: ipHash,
          _max_actions: rlSetting.max_actions,
          _window_seconds: rlSetting.window_seconds,
        });
        if (cancelled) return;
        if (allowed === false) {
          // Ask the server how long until the oldest allowed hit ages out.
          const { data: retry } = await supabase.rpc(
            "get_redirect_rate_retry_seconds",
            { _ip_hash: ipHash, _window_seconds: rlSetting.window_seconds },
          );
          if (cancelled) return;
          setRetryAfter(typeof retry === "number" ? retry : rlSetting.window_seconds);
          setStatus("rate-limited");
          return;
        }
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
          _ip_hash: ipHash,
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

  if (status === "rate-limited") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10">
            <AlertCircle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Too many redirects</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You've followed a lot of short links recently.{" "}
            {retryAfter && retryAfter > 0
              ? `Please try again in ${formatRetryAfter(retryAfter)}.`
              : "Please wait a minute and try again."}
          </p>
          <div className="mt-6">
            <Button asChild variant="outline">
              <Link to="/">Go to Homepage</Link>
            </Button>
          </div>
        </div>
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
