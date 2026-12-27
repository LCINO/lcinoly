import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  Check,
  Link2,
  MousePointerClick,
  ShieldCheck,
  Store,
  UserRound,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/hooks/use-auth";
import { HeroQuickShorten } from "@/components/HeroQuickShorten";
import { ProWaitlistDialog } from "@/components/ProWaitlistDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";
import { RouteScene } from "@/components/landing/RouteScene";
import {
  AgentVisual,
  AnalyticsVisual,
  DomainVisual,
  PhoneVisual,
  SafetyVisual,
} from "@/components/landing/visuals";
import { cn } from "@/lib/utils";

const TITLE = "Lcinoly: short links that know where to go";
const DESCRIPTION =
  "Shorten links on your own domain, send each visitor to the right page, build a bio page and see where every click comes from. Free to use.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
  }),
  component: Index,
});

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#domains", label: "Your domain" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

function Index() {
  const { user } = useAuth();
  const primaryTo = user ? "/dashboard" : "/signup";

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <MarketingHeader signedIn={!!user} />

      <main>
        <section className="relative px-4 pb-20 pt-12 sm:px-6 sm:pb-28 sm:pt-20">
          <div aria-hidden className="bg-grid mask-radial pointer-events-none absolute inset-0" />
          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
            <div className="min-w-0">
              <h1 className="text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-6xl lg:text-[4.25rem]">
                Short links that know <Accent>where to go</Accent>
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
                One link on your own domain. Lcinoly sends each visitor to the right page and shows
                you where every click came from.
              </p>
              <HeroQuickShorten />
              <p className="mt-4 text-sm text-muted-foreground">
                Free to use, no card needed. Try it now, sign up later.
              </p>
            </div>
            <RouteScene />
          </div>
        </section>

        <section id="features" className="scroll-mt-16 px-4 pb-24 sm:px-6 sm:pb-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  Everything after <Accent>paste</Accent>
                </>
              }
            >
              The jobs people usually split across a shortener, a bio page builder and an analytics
              tool, done in one place.
            </SectionHeading>

            <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Feature
                className="lg:col-span-7"
                icon={BarChart3}
                title="See who clicked, not just how many"
                points={[
                  "Country, city, device and language",
                  "Where visitors came from",
                  "Conversions and CSV export",
                  "Dashboards you arrange yourself",
                ]}
              >
                <AnalyticsVisual />
              </Feature>
              <Feature
                className="lg:col-span-5"
                icon={UserRound}
                title="A bio page that looks like you"
                points={[
                  "12 layouts and 14 themes",
                  "Galleries, maps, embeds",
                  "Email capture and donations",
                  "YouTube and RSS feeds",
                ]}
              >
                <PhoneVisual />
              </Feature>
              <Feature
                className="lg:col-span-5"
                icon={Bot}
                title="Your AI assistant can run it"
                points={[
                  "MCP server for Claude, ChatGPT and more",
                  "Command line tool and API",
                  "AI titles, tags and captions",
                ]}
              >
                <AgentVisual />
              </Feature>
              <Feature
                className="lg:col-span-4"
                icon={Link2}
                title="Fine control over every link"
                points={[
                  "Rules by country, system and browser",
                  "Backup address if a page goes down",
                  "UTM builder, pixels and cloaking",
                  "QR codes, folders, tags, CSV import",
                  "Scheduling, expiry and passwords",
                  "301 or 302 redirects",
                ]}
              />
              <Feature
                className="lg:col-span-3"
                icon={ShieldCheck}
                title="Safe to click"
                points={["Google Safe Browsing"]}
              >
                <SafetyVisual />
              </Feature>
            </div>
          </div>
        </section>

        {/* The one thing most shorteners cannot do, so it gets its own room. */}
        <section
          id="domains"
          className="scroll-mt-16 bg-ink px-4 py-20 text-paper sm:px-6 sm:py-28"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div>
              <h2 className="text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">
                Use your main domain, even with a <Accent>website on it</Accent>
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/70">
                No separate short domain to buy. Lcinoly works beside your live site: your pages
                stay as they are, and only your short links go through us.
              </p>
              <ol className="mt-8 space-y-4">
                {[
                  "Add your domain and one DNS record to prove it is yours.",
                  "Install our WordPress plugin, or add a route in Cloudflare.",
                  "Share yourname.com/anything.",
                ].map((step, i) => (
                  <li key={step} className="flex gap-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/20 font-mono text-xs">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 text-white/85">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
            <DomainVisual />
          </div>
        </section>

        <section className="px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  Built for people who <Accent>share</Accent> for a living
                </>
              }
            />
            <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((a) => (
                <article
                  key={a.title}
                  className="group border-t border-foreground/20 pt-5 max-sm:text-center"
                >
                  <a.icon className="icon-nudge h-6 w-6 text-primary max-sm:mx-auto" />
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">{a.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {a.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-16 px-4 pb-24 sm:px-6 sm:pb-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  Free today, <Accent>all of it</Accent>
                </>
              }
            >
              Every feature on this page is included. Pro is on the way for teams that need more.
            </SectionHeading>
            <div className="mt-12 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <div className="premium-card rounded-3xl p-7 sm:p-10">
                <div className="flex flex-wrap items-end justify-between gap-6">
                  <div>
                    <h3 className="text-lg font-semibold">Free</h3>
                    <p className="mt-2 text-6xl font-semibold tracking-[-0.05em]">$0</p>
                  </div>
                  <Button size="lg" asChild>
                    <Link to={primaryTo}>
                      {user ? "Open dashboard" : "Start free"} <ArrowRight />
                    </Link>
                  </Button>
                </div>
                <CheckList items={FREE_FEATURES} className="mt-9 sm:grid-cols-2" />
              </div>
              <div className="rounded-3xl border border-dashed border-foreground/25 p-7 sm:p-10">
                <h3 className="flex items-center justify-between gap-3 text-lg font-semibold">
                  Pro
                  <span className="text-sm font-normal text-muted-foreground">Coming soon</span>
                </h3>
                <p className="mt-2 text-6xl font-semibold tracking-[-0.05em]">
                  $12
                  <span className="text-base font-normal tracking-normal text-muted-foreground">
                    {" "}
                    a month
                  </span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">or $9 a month, billed yearly</p>
                <CheckList items={PRO_FEATURES} className="mt-7" />
                <ProWaitlistDialog
                  trigger={
                    <Button size="lg" variant="outline" className="mt-8 w-full">
                      Join the waitlist
                    </Button>
                  }
                />
              </div>
            </div>
          </div>
        </section>

        <section
          id="faq"
          className="scroll-mt-16 border-t border-border px-4 py-24 sm:px-6 sm:py-32"
        >
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.7fr_1.3fr]">
            <SectionHeading title="Good questions" />
            <Accordion type="single" collapsible className="border-t border-border">
              {FAQS.map((faq, index) => (
                <AccordionItem key={faq.question} value={`faq-${index}`}>
                  <AccordionTrigger className="py-5 text-left text-base hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="max-w-2xl pr-8 text-base leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 rounded-3xl bg-primary p-8 text-primary-foreground sm:p-14 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="max-w-2xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
              Your next link is ten seconds away
            </h2>
            <Button
              size="lg"
              className="h-12 shrink-0 bg-ink px-7 text-paper hover:bg-ink/85"
              asChild
            >
              <Link to={primaryTo}>
                {user ? "Open dashboard" : "Start free"} <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <MarketingFooter signedIn={!!user} />
    </div>
  );
}

/** Serif italic coral words, the Lcino signature. */
function Accent({ children }: { children: ReactNode }) {
  return (
    <em className="gradient-text -mr-[0.06em] pr-[0.06em] font-serif text-[1.08em] font-normal italic tracking-[-0.02em]">
      {children}
    </em>
  );
}

function SectionHeading({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">
        {title}
      </h2>
      {children && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}

function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("grid gap-x-6 gap-y-3 text-sm", className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Feature({
  icon: Icon,
  title,
  points,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  points: string[];
  className?: string;
  children?: ReactNode;
}) {
  return (
    <article
      className={cn(
        "premium-card tilt-card group flex flex-col gap-7 rounded-3xl p-6 sm:p-8",
        className,
      )}
    >
      <div className="max-sm:text-center">
        <Icon className="icon-nudge h-6 w-6 text-primary max-sm:mx-auto" />
        <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{title}</h3>
      </div>
      {children && <div className="flex flex-1 flex-col justify-center">{children}</div>}
      <CheckList items={points} className="text-muted-foreground" />
    </article>
  );
}

function MarketingHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between">
        <Link to="/" aria-label="Lcinoly home">
          <Logo byline animated />
        </Link>
        <nav aria-label="Homepage" className="hidden items-center gap-7 text-sm md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {signedIn ? (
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
  );
}

function MarketingFooter({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="px-4 pb-10 pt-4 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 border-t border-border pt-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Logo className="text-foreground" />
          <span>
            Made by{" "}
            <a
              href="https://lcino.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline-offset-4 hover:underline"
            >
              Lcino
            </a>
          </span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="hover:text-foreground">
              {item.label}
            </a>
          ))}
          <Link to={signedIn ? "/dashboard" : "/login"} className="hover:text-foreground">
            {signedIn ? "Dashboard" : "Log in"}
          </Link>
        </nav>
        <span>© {new Date().getFullYear()} Lcinoly</span>
      </div>
    </footer>
  );
}

const FREE_FEATURES = [
  "Short links, redirect rules and QR codes",
  "Bio pages with every layout and theme",
  "Full analytics and CSV export",
  "Your own domains",
  "AI writing and theme tools",
  "MCP server, CLI and API",
  "Folders, tags and CSV import",
  "Safe Browsing checks",
];

const PRO_FEATURES = [
  "Longer analytics history",
  "Team seats and client workspaces",
  "Higher AI limits",
  "Priority support",
];

const AUDIENCES: Array<{ title: string; description: string; icon: LucideIcon }> = [
  {
    title: "Affiliate marketers",
    description:
      "Swap an offer once and every old post follows. See which channels and cities convert.",
    icon: MousePointerClick,
  },
  {
    title: "Creators",
    description: "One bio link for your videos, feeds, shop and socials, in your own style.",
    icon: Video,
  },
  {
    title: "Small businesses",
    description: "Share links customers recognise, because they carry your own name.",
    icon: Store,
  },
  {
    title: "Agencies",
    description: "Keep clients apart with folders and domains, and report on what each one needs.",
    icon: BriefcaseBusiness,
  },
];

const FAQS = [
  {
    question: "Is Lcinoly really free?",
    answer:
      "Yes. Every feature currently available is included free, with no active paywalls. A Pro plan is planned but is not available yet.",
  },
  {
    question: "Can I use my own domain?",
    answer:
      "Yes. You can connect a separate short domain, or your main domain that already has a website on it. For a live site we give you a WordPress plugin, or a small Cloudflare route for any other site.",
  },
  {
    question: "Will short links slow down or break my website?",
    answer:
      "Your home page and deeper pages go straight to your site. Only a single word after your domain is checked for a short link, and if there is none, or Lcinoly cannot be reached, your site answers as usual. Just avoid giving a link the same name as one of your pages.",
  },
  {
    question: "Can I build a bio page like Linktree?",
    answer:
      "Yes. You can publish several pages, each with its own layout and theme, and add galleries, maps, embeds, email capture, donations, YouTube and RSS feeds.",
  },
  {
    question: "Can I use it from Claude or ChatGPT?",
    answer:
      "Yes. Add the Lcinoly MCP server to your assistant and it can create links, change them and read their statistics for you. There is also a command line tool.",
  },
  {
    question: "Is my data safe?",
    answer:
      "Links are checked with Google Safe Browsing, sign-ups and redirects are rate limited, and admin tools are limited by role.",
  },
];
