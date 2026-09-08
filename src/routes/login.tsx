import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, BarChart3, Link2, Loader2, MousePointer2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/ThemeToggle";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Login — Lcinoly" },
      { name: "description", content: "Sign in to your URL shortener account." },
      { property: "og:title", content: "Login — Lcinoly" },
      { property: "og:description", content: "Sign in to your Lcinoly account to manage links, bio pages, and analytics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard", replace: true });
  }, [user, loading, navigate]);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailValid) return toast.error("Please enter a valid email address.");
    if (password.length < 8) return toast.error("Password must be at least 8 characters.");

    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setSubmitting(false);

    if (error) return toast.error(error.message);
    toast.success("Welcome back!");
    navigate({ to: "/dashboard", replace: true });
  };

  const handleGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) toast.error(error.message);
  };

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-2">
      <section className="relative flex min-h-dvh flex-col px-6 py-6 sm:px-10 lg:px-14 xl:px-20">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold text-foreground" aria-label="Lcinoly home">
            <Link2 className="h-5 w-5 text-primary" />
            <span>Lcinoly</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 items-center py-12">
          <div className="w-full">
            <div className="mb-9">
              <p className="mb-3 text-sm font-semibold text-primary">Welcome back</p>
              <h1 className="text-3xl font-bold text-foreground sm:text-4xl">Log in to your account</h1>
              <p className="mt-3 text-base text-muted-foreground">Enter your details to manage every link in one place.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="font-semibold">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-12 bg-muted/35 px-4 focus-visible:ring-2"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="font-semibold">Password</Label>
                  <Link to="/forgot-password" className="text-sm font-medium text-primary hover:text-primary/80">
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="h-12 bg-muted/35 px-4 focus-visible:ring-2"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 w-full font-semibold" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium text-muted-foreground">OR</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <Button variant="outline" size="lg" className="h-12 w-full bg-background font-semibold" onClick={handleGoogle}>
              <GoogleIcon className="h-4 w-4" />
              Continue with Google
            </Button>

            <p className="mt-8 text-center text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Link to="/signup" className="font-semibold text-primary hover:text-primary/80">
                Sign up for free
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground sm:text-left">Secure access to your Lcinoly workspace</p>
      </section>

      <section className="relative hidden min-h-dvh overflow-hidden border-l border-border bg-card lg:flex lg:items-center lg:justify-center">
        <div className="absolute inset-0 mesh-bg opacity-70" />
        <div className="absolute inset-0 bg-background/30" />
        <div className="relative z-10 w-full max-w-xl px-12 xl:px-16">
          <div className="mb-10 max-w-lg">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              One workspace. Every connection.
            </div>
            <h2 className="text-4xl font-bold leading-tight text-foreground xl:text-5xl">
              Turn every click into a clearer next move.
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
              Shorten, share, and understand your links from one focused workspace.
            </p>
          </div>

          <div className="relative h-80" aria-hidden="true">
            <div className="absolute left-0 top-7 w-[82%] rounded-lg border border-border bg-card p-5 shadow-elegant">
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
                    <Link2 className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">lcinoly.com/launch</p>
                    <p className="mt-1 text-xs text-muted-foreground">Your latest campaign</p>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="h-1.5 rounded-full bg-primary" />
                <div className="h-1.5 rounded-full bg-accent" />
                <div className="h-1.5 rounded-full bg-muted" />
              </div>
            </div>

            <div className="absolute bottom-4 right-0 w-[62%] rounded-lg border border-primary/25 bg-card/95 p-5 shadow-glow backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Clicks this week</p>
                  <p className="mt-1 text-3xl font-bold text-foreground">12,480</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <BarChart3 className="h-5 w-5" />
                </span>
              </div>
              <div className="mt-6 flex h-16 items-end gap-2">
                {[35, 55, 42, 72, 58, 88, 70].map((height, index) => (
                  <span key={index} className="flex-1 rounded-t-sm bg-primary/80" style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>

            <div className="absolute bottom-16 left-3 flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2.5 shadow-elegant">
              <MousePointer2 className="h-4 w-4 text-primary" />
              <span className="text-xs font-semibold text-foreground">Live insights</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.26 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
      <path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.12-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.95l3.66-2.84Z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"/>
    </svg>
  );
}
