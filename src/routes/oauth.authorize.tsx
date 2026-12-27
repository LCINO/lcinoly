import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { Check, Link2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/oauth/authorize")({
  ssr: false,
  head: () => ({ meta: [{ title: "Connect an app — Lcinoly" }] }),
  component: AuthorizePage,
});

const PARAMS_KEY = "lcinoly-oauth-request";
const SESSION_KEY = "lcinoly-connector";

/**
 * A second Supabase client, so the connected app gets a session of its own and
 * the dashboard's sign-in in this browser is left alone.
 */
function connectorClient(): SupabaseClient {
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        storageKey: SESSION_KEY,
        storage: window.sessionStorage,
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}

type AppInfo = { client_name: string; redirect_host: string };

function AuthorizePage() {
  const client = useRef<SupabaseClient | null>(null);
  const started = useRef(false);
  const [params, setParams] = useState<Record<string, string> | null>(null);
  const [app, setApp] = useState<AppInfo | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    client.current = connectorClient();
    void (async () => {
      const query = Object.fromEntries(new URLSearchParams(window.location.search));
      let request = query;
      // Coming back from Google: ?code belongs to Google sign-in, and the app's
      // own request was set aside before leaving.
      if (!query.client_id) {
        request = JSON.parse(window.sessionStorage.getItem(PARAMS_KEY) ?? "{}");
        if (query.code) {
          const { data, error: failed } = await client.current!.auth.exchangeCodeForSession(
            query.code,
          );
          if (failed) setError(failed.message);
          else setSession(data.session);
        }
        window.history.replaceState(null, "", `/oauth/authorize?${new URLSearchParams(request)}`);
      }
      const res = await fetch(`/oauth/client?${new URLSearchParams(request)}`);
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error_description ?? body.error ?? "This sign-in link is not valid.");
        return;
      }
      setParams(request);
      setApp(body as AppInfo);
    })();
  }, []);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: failed } = await client.current!.auth.signInWithPassword({
      email,
      password,
    });
    setBusy(false);
    if (failed) setError(failed.message);
    else setSession(data.session);
  };

  const signInWithGoogle = async () => {
    window.sessionStorage.setItem(PARAMS_KEY, JSON.stringify(params));
    const { error: failed } = await client.current!.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/oauth/authorize` },
    });
    if (failed) setError(failed.message);
  };

  const forget = () => {
    window.sessionStorage.removeItem(PARAMS_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
  };

  const allow = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/oauth/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ params, refresh_token: session!.refresh_token }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.redirect) {
      setBusy(false);
      setSession(null);
      setError(body.error_description ?? body.error ?? "Could not connect. Try again.");
      return;
    }
    forget();
    window.location.assign(body.redirect);
  };

  const cancel = () => {
    forget();
    const target = new URL(params!.redirect_uri);
    target.searchParams.set("error", "access_denied");
    if (params!.state) target.searchParams.set("state", params!.state);
    target.searchParams.set("iss", window.location.origin);
    window.location.assign(target.href);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <Card className="w-full max-w-md shadow-xl">
        <CardContent className="space-y-6 p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Link2 className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold">Lcinoly</span>
          </div>

          {!app && !error && (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {app && (
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">Connect {app.client_name}</h1>
              <p className="text-sm text-muted-foreground">
                After you allow it, you will be sent to{" "}
                <span className="font-semibold text-foreground">{app.redirect_host}</span>. Only
                continue if you started this yourself.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}

          {app && !session && (
            <>
              <form onSubmit={signIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign in
                </Button>
              </form>
              <Button variant="outline" className="w-full" onClick={signInWithGoogle}>
                Continue with Google
              </Button>
            </>
          )}

          {app && session && (
            <>
              <p className="text-sm">
                Signed in as <span className="font-semibold">{session.user.email}</span>
              </p>
              <ul className="space-y-2 text-sm">
                {[
                  "Create, edit and delete your short links",
                  "Read your link analytics",
                  "See your domains and bio pages",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={cancel} disabled={busy}>
                  Cancel
                </Button>
                <Button className="flex-1" onClick={allow} disabled={busy}>
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  Allow
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
