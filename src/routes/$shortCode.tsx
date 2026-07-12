import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";
import { firePixels } from "@/lib/retargeting";
import { formatRetryAfter } from "@/lib/format-duration";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Reserved static routes are matched before this dynamic route, so /login,
// /signup, /dashboard, /forgot-password, /reset-password still work.
export const Route = createFileRoute("/$shortCode")({
  component: ShortCodeRedirect,
});

type Status = "loading" | "not-found" | "rate-limited" | "password";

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

async function checkUrlLive(url: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke("check-url-live", {
      body: { url },
    });
    if (error) {
      console.warn("[shortCode] check-url-live error:", error);
      return false;
    }
    return !!(data && data.live === true);
  } catch (err) {
    console.warn("[shortCode] check-url-live threw:", err);
    return false;
  }
}

// Walks the primary + backup URLs in order and returns the first that
// check-url-live says is reachable. Returns null if all candidates fail.
async function resolveLiveUrl(candidates: Array<string | null | undefined>): Promise<string | null> {
  for (const c of candidates) {
    if (!c || typeof c !== "string") continue;
    const trimmed = c.trim();
    if (!trimmed) continue;
    // eslint-disable-next-line no-await-in-loop
    const live = await checkUrlLive(trimmed);
    if (live) return trimmed;
  }
  return null;
}

async function logClick(shortCode: string, ipHash: string | undefined) {
  try {
    const { error: logError } = await supabase.rpc("log_click", {
      _short_code: shortCode,
      _user_agent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
      _referrer:
        typeof document !== "undefined" && document.referrer ? document.referrer : undefined,
      _ip_hash: ipHash,
    });
    if (logError) console.error("[shortCode] log_click RPC failed:", logError);
  } catch (err) {
    console.error("[shortCode] log_click threw:", err);
  }
}

// Resolves the best URL from the fallback chain, logs the click, fires any
// configured retargeting pixels, and then redirects. If nothing in the chain
// is reachable, redirects visitors to the app homepage instead of showing an
// error.
async function resolveAndRedirect(
  shortCode: string,
  candidates: Array<string | null | undefined>,
  ipHash: string | undefined,
  fbPixelId?: string | null,
  googleAdsId?: string | null,
) {
  const target = await resolveLiveUrl(candidates);
  await logClick(shortCode, ipHash);
  await firePixels(fbPixelId, googleAdsId);
  if (target) {
    window.location.replace(target);
  } else {
    window.location.replace("/");
  }
}

function ShortCodeRedirect() {
  const { shortCode } = Route.useParams();
  const [status, setStatus] = useState<Status>("loading");
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [ipHash, setIpHash] = useState<string | undefined>(undefined);
  const [password, setPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);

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
      let localIpHash: string | undefined;
      const clientKey = getClientKey();
      if (clientKey) {
        try {
          localIpHash = await hashKey(clientKey);
        } catch {
          localIpHash = undefined;
        }
      }
      if (cancelled) return;
      setIpHash(localIpHash);

      // Rate limit.
      if (localIpHash) {
        const rlSetting = await getRateLimitSetting("redirect");
        if (cancelled) return;
        const { data: allowed } = await supabase.rpc("check_redirect_rate_limit", {
          _ip_hash: localIpHash,
          _max_actions: rlSetting.max_actions,
          _window_seconds: rlSetting.window_seconds,
        });
        if (cancelled) return;
        if (allowed === false) {
          const { data: retry } = await supabase.rpc(
            "get_redirect_rate_retry_seconds",
            { _ip_hash: localIpHash, _window_seconds: rlSetting.window_seconds },
          );
          if (cancelled) return;
          setRetryAfter(typeof retry === "number" ? retry : rlSetting.window_seconds);
          setStatus("rate-limited");
          return;
        }
      }

      // Password gate: don't redirect, don't log yet.
      if (row.has_password) {
        setStatus("password");
        return;
      }

      if (!row.original_url) {
        setStatus("not-found");
        return;
      }

      if (cancelled) return;
      await resolveAndRedirect(
        shortCode,
        [row.original_url, row.backup_url_1, row.backup_url_2],
        localIpHash,
        row.fb_pixel_id,
        row.google_ads_id,
      );
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [shortCode]);

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (cooldownUntil && Date.now() < cooldownUntil) {
      const secs = Math.ceil((cooldownUntil - Date.now()) / 1000);
      setPwError(`Too many attempts. Try again in ${secs}s.`);
      return;
    }
    if (!password) {
      setPwError("Enter the password");
      return;
    }
    setVerifying(true);
    const { data, error } = await supabase.rpc(
      "verify_link_password_with_backups",
      { _short_code: shortCode, _password: password },
    );
    setVerifying(false);
    if (error) {
      setPwError("Could not verify password, please try again");
      return;
    }
    const row = Array.isArray(data) ? data[0] : null;
    const url = row?.original_url ?? null;
    if (!url) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setCooldownUntil(Date.now() + 15_000);
        setPwError("Incorrect password. Too many attempts — please wait 15s before trying again.");
      } else {
        setPwError("Incorrect password, please try again");
      }
      return;
    }
    setStatus("loading");
    await resolveAndRedirect(
      shortCode,
      [url, row?.backup_url_1, row?.backup_url_2],
      ipHash,
      row?.fb_pixel_id,
      row?.google_ads_id,
    );
  };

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

  if (status === "password") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">
              This link is password protected
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter the password to continue to the destination.
            </p>
          </div>
          <form onSubmit={handleSubmitPassword} className="mt-6 space-y-3">
            <Input
              type="password"
              autoComplete="current-password"
              autoFocus
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!pwError}
              className="h-11 rounded-lg"
              disabled={verifying}
            />
            {pwError && <p className="text-sm text-destructive">{pwError}</p>}
            <Button type="submit" className="w-full h-11" disabled={verifying}>
              {verifying ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying…
                </>
              ) : (
                "Continue"
              )}
            </Button>
          </form>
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
