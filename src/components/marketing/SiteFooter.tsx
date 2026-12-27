import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ArrowUp,
  CircleHelp,
  CreditCard,
  FileText,
  Globe,
  Home,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  LogIn,
  Rocket,
  Scale,
  ShieldCheck,
  Sparkles,
  Tag,
  Trophy,
  Webhook,
  type LucideIcon,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/Logo";
import { GUIDES, type GuideMeta } from "@/content/guides/meta";
import { useAuth } from "@/hooks/use-auth";

const PRODUCT = [
  { hash: "features", label: "Features", icon: Sparkles },
  { hash: "domains", label: "Your domain", icon: Globe },
  { hash: "compare", label: "Compare", icon: ArrowLeftRight },
  { hash: "pricing", label: "Pricing", icon: CreditCard },
  { hash: "faq", label: "FAQ", icon: CircleHelp },
];

const GUIDE_ICONS: Record<GuideMeta["slug"], LucideIcon> = {
  "best-url-shorteners": Trophy,
  "best-bitly-alternatives": Link2,
  "best-rebrandly-alternatives": Tag,
  "best-short-io-alternatives": Webhook,
  "best-dub-alternatives": Rocket,
  "best-linktree-alternatives": LayoutDashboard,
};

const COMPANY = [
  { href: "https://lcino.com/", label: "Lcino", icon: Home },
  { href: "https://lcino.com/support", label: "Support", icon: LifeBuoy },
  { href: "https://lcino.com/privacy", label: "Privacy", icon: ShieldCheck },
  { href: "https://lcino.com/terms", label: "Terms", icon: FileText },
  { href: "https://lcino.com/legal", label: "All policies", icon: Scale },
];

const LINK_CLASS =
  "group/link inline-flex items-center gap-3 text-muted-foreground transition-colors hover:text-foreground";

/** Footer in the Lcino family layout: the name sits behind the link columns. */
export function SiteFooter() {
  const { user } = useAuth();
  return (
    <footer className="relative isolate overflow-hidden border-t border-border px-4 sm:px-6">
      <div className="relative mx-auto max-w-6xl pb-14 pt-16 sm:pt-20">
        <p
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 -z-10 -translate-y-1/2 select-none whitespace-nowrap text-center text-[27vw] font-semibold leading-none tracking-[-0.05em] text-foreground/[0.05] lg:text-[min(27vw,22rem)]"
        >
          Lcinoly
        </p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 text-sm lg:grid-cols-[1.5fr_1fr_1.35fr_0.9fr]">
          <div className="max-lg:col-span-2">
            <Logo animated />
            <p className="mt-4 max-w-[17rem] text-[15px] leading-relaxed text-muted-foreground">
              Short links, bio pages and click analytics on your own domain.
            </p>
          </div>
          <FooterColumn title="Product">
            {PRODUCT.map((s) => (
              <Link key={s.hash} to="/" hash={s.hash} className={LINK_CLASS}>
                <IconTile icon={s.icon} />
                {s.label}
              </Link>
            ))}
            <Link to={user ? "/dashboard" : "/login"} className={LINK_CLASS}>
              <IconTile icon={user ? LayoutDashboard : LogIn} />
              {user ? "Dashboard" : "Log in"}
            </Link>
          </FooterColumn>
          <FooterColumn title="Guides" className="max-lg:order-last max-lg:col-span-2">
            {GUIDES.map((g) => (
              <Link
                key={g.slug}
                to="/guides/$slug"
                params={{ slug: g.slug }}
                className={LINK_CLASS}
              >
                <IconTile icon={GUIDE_ICONS[g.slug]} />
                {g.short}
              </Link>
            ))}
          </FooterColumn>
          <FooterColumn title="Company">
            {COMPANY.map((c) => (
              <a
                key={c.href}
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
              >
                <IconTile icon={c.icon} />
                {c.label}
              </a>
            ))}
          </FooterColumn>
        </div>
      </div>

      <div className="mx-auto max-w-6xl">
        <div
          aria-hidden
          className="h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent"
        />
        <div className="flex flex-col items-center justify-between gap-5 py-7 md:flex-row">
          <div className="flex items-center gap-3 text-xs leading-relaxed text-muted-foreground max-md:flex-col max-md:text-center">
            <LogoMark className="h-5 w-5" />
            <p>
              © {new Date().getFullYear()} Lcinoly. Developed by{" "}
              <span className="text-foreground">Lcino</span>. Other product names belong to their
              owners.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <p className="flex h-10 items-center gap-3 rounded-full border border-primary/40 bg-card px-4 shadow-[0_0_24px_-6px_var(--coral-1)]">
              <span aria-hidden className="relative flex h-2 w-2">
                <span className="absolute inset-0 rounded-full bg-chart-2 motion-safe:animate-ping" />
                <span className="relative h-2 w-2 rounded-full bg-chart-2" />
              </span>
              <span className="font-mono text-xs">Lcinoly</span>
              <span aria-hidden className="h-4 w-px bg-border" />
              <span className="gradient-text pr-0.5 font-serif text-base italic leading-none">
                knows where to go
              </span>
            </p>
            <button
              type="button"
              aria-label="Back to top"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "auto"
                    : "smooth",
                })
              }
              className="group/top grid h-10 w-10 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
            >
              <ArrowUp className="h-4 w-4 transition-transform group-hover/top:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-border bg-card transition-[transform,border-color] duration-200 group-hover/link:border-primary/50 motion-safe:group-hover/link:-translate-y-0.5 motion-safe:group-hover/link:-rotate-6">
      <Icon aria-hidden className="h-4 w-4 text-primary" />
    </span>
  );
}

function FooterColumn({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <nav aria-label={title} className={className}>
      <p className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
        <span aria-hidden className="h-px w-4 bg-current" />
        {title}
      </p>
      <div className="mt-5 flex flex-col items-start gap-2.5">{children}</div>
    </nav>
  );
}
