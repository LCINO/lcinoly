import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GUIDES } from "@/content/guides/meta";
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

      <footer className="relative overflow-hidden border-t border-border px-4 pt-14 sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-10 text-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.3fr_0.8fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs leading-relaxed text-muted-foreground">
              Short links, bio pages and click analytics on your own domain.
            </p>
          </div>
          <FooterColumn title="Product">
            {SECTIONS.map((s) => (
              <Link key={s.hash} to="/" hash={s.hash}>
                {s.label}
              </Link>
            ))}
          </FooterColumn>
          <FooterColumn title="Guides">
            {GUIDES.map((g) => (
              <Link key={g.slug} to="/guides/$slug" params={{ slug: g.slug }}>
                {g.short}
              </Link>
            ))}
          </FooterColumn>
          <FooterColumn title="Lcino">
            <a href="https://lcino.com/" target="_blank" rel="noopener noreferrer">
              lcino.com
            </a>
            <Link to={user ? "/dashboard" : "/login"}>{user ? "Dashboard" : "Log in"}</Link>
          </FooterColumn>
        </div>
        <p className="mx-auto mt-12 max-w-6xl text-sm text-muted-foreground">
          © {new Date().getFullYear()} Lcinoly, made by Lcino. Other product names belong to their
          owners.
        </p>
        <p
          aria-hidden
          className="pointer-events-none -mb-[0.2em] mt-6 select-none text-center text-[24vw] font-semibold leading-[0.9] tracking-[-0.06em] text-foreground/[0.045] lg:text-[17rem]"
        >
          Lcinoly
        </p>
      </footer>
    </div>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="font-medium">{title}</p>
      <div className="mt-4 flex flex-col items-start gap-3 text-muted-foreground [&>a:hover]:text-foreground">
        {children}
      </div>
    </nav>
  );
}
