import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";

const SECTIONS = [
  { hash: "features", label: "Features" },
  { hash: "domains", label: "Your domain" },
  { hash: "compare", label: "Compare" },
  { hash: "pricing", label: "Pricing" },
  { hash: "faq", label: "FAQ" },
];

/** Header and footer shared by the home page and the guides. */
export function MarketingShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
          <Link to="/" aria-label="Lcinoly home">
            <Logo byline animated />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-6 text-sm lg:flex">
            {SECTIONS.map((s) => (
              <Link
                key={s.hash}
                to="/"
                hash={s.hash}
                className="text-muted-foreground transition-colors hover:text-foreground"
              >
                {s.label}
              </Link>
            ))}
            <Link
              to="/guides"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Guides
            </Link>
          </nav>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            {user ? (
              <Button asChild>
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" className="px-3" asChild>
                  <Link to="/login">Log in</Link>
                </Button>
                <Button className="hidden sm:inline-flex" asChild>
                  <Link to="/signup">Start free</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {children}

      <SiteFooter />
    </div>
  );
}
