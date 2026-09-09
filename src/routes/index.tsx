import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  Globe2,
  Link2,
  Minus,
  MousePointerClick,
  Palette,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lcinoly — Links, Bio Pages & Analytics" },
      {
        name: "description",
        content: "Shorten links, build bio pages, understand every click, and grow with AI-powered tools and branded domains.",
      },
      { property: "og:title", content: "Lcinoly — One link platform. Every way to grow." },
      {
        property: "og:description",
        content: "Short links, bio pages, analytics, AI tools, and branded domains in one platform.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Lcinoly — One link platform. Every way to grow." },
      {
        name: "twitter:description",
        content: "Short links, bio pages, analytics, AI tools, and branded domains in one platform.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground [scroll-behavior:smooth]">
      <MarketingHeader user={user} />

      <main>
        <section className="relative border-b border-border px-4 pb-20 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
          <div aria-hidden className="mesh-bg pointer-events-none absolute inset-0 opacity-50 dark:opacity-70" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[0.92fr_1.08fr]">
            <div className="max-w-2xl">
              <Badge variant="outline" className="mb-6 gap-2 border-primary/30 bg-primary/10 px-3 py-1 text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                AI-powered link management
              </Badge>
              <h1 className="text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
                One link platform. <span className="gradient-text">Every way to grow.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground sm:text-xl">
                Shorten and brand every URL, build a standout bio page, and turn every click into a useful signal—with AI helping at each step.
              </p>
              <HeroQuickShorten />
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <Button size="lg" className="h-12 gap-2 shadow-glow" asChild>
                  <Link to={user ? "/dashboard" : "/signup"}>
                    {user ? "Open dashboard" : "Get started free"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="h-12" asChild>
                  <a href="#features">See how it works</a>
                </Button>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-chart-3" />Free to start</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-chart-3" />No card required</span>
                <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-chart-3" />All current features included</span>
              </div>
            </div>

            <ProductFlow />
          </div>
        </section>

        <section id="features" className="scroll-mt-20 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="One connected toolkit"
              title="From first click to lasting connection"
              description="Lcinoly brings the work usually split across link shorteners, bio-page builders, analytics tools, and AI assistants into one focused workspace."
            />
            <div className="mt-14 grid gap-5 lg:grid-cols-12">
              {featureGroups.map((group) => (
                <FeatureGroup key={group.title} {...group} />
              ))}
            </div>
          </div>
        </section>

        <section id="compare" className="scroll-mt-20 border-y border-border bg-muted/30 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Why switch?"
              title="One home for links and bio pages"
              description="Stop stitching together separate products to manage your brand, destinations, audience, and reporting."
            />
            <ComparisonTable />
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Competitor capabilities and plan availability change frequently. Verify each comparison against the providers’ current public pricing and feature pages before relying on it.
            </p>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-5xl">
            <SectionHeading
              eyebrow="Simple pricing"
              title="Everything we have built, free today"
              description="No feature maze and no surprise paywalls. Use the complete current product while the next chapter takes shape."
            />
            <div className="mt-14 grid gap-6 md:grid-cols-2">
              <div className="premium-card overflow-hidden p-7 sm:p-9">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-primary">Free</p>
                    <p className="mt-3 text-5xl font-bold">$0</p>
                    <p className="mt-2 text-sm text-muted-foreground">All current features included</p>
                  </div>
                  <Badge className="bg-primary/15 text-primary shadow-none hover:bg-primary/15">Available now</Badge>
                </div>
                <ul className="mt-8 grid gap-3 text-sm">
                  {freeFeatures.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-chart-3" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Button className="mt-9 w-full" size="lg" asChild>
                  <Link to={user ? "/dashboard" : "/signup"}>{user ? "Open dashboard" : "Sign up free"}</Link>
                </Button>
              </div>

              <div className="premium-card relative overflow-hidden border-primary/25 p-7 sm:p-9">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-primary">Pro</p>
                    <p className="mt-3 text-5xl font-bold">$12<span className="text-base font-medium text-muted-foreground">/month</span></p>
                    <p className="mt-2 text-sm text-muted-foreground">$9/month billed annually</p>
                  </div>
                  <Badge variant="secondary">Billing launching soon</Badge>
                </div>
                <div className="mt-8 flex gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <WandSparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <p className="text-sm leading-6">
                    Unlock unlimited links, advanced analytics &amp; priority support.
                  </p>
                </div>
                <ul className="mt-6 grid gap-3 text-sm">
                  {proFeatures.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <ProWaitlistDialog
                  trigger={<Button className="mt-9 w-full" size="lg" variant="outline">Upgrade to Pro</Button>}
                />
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Pro billing launches soon — join the waitlist and we&apos;ll email you the moment it&apos;s live.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-muted/30 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              eyebrow="Built for real work"
              title="Different goals. One adaptable platform."
              description="Whether one person or a whole client roster depends on the link, Lcinoly keeps the experience polished and the results visible."
            />
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {audiences.map((audience) => (
                <article key={audience.title} className="premium-card flex flex-col items-center p-6 text-center">
                  <IconBox icon={audience.icon} tone={audience.tone} />
                  <h3 className="mt-5 text-lg font-semibold">{audience.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{audience.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-[0.75fr_1.25fr]">
            <SectionHeading
              eyebrow="Questions, answered"
              title="Know what you are signing up for"
              description="The essentials about pricing, domains, bio pages, security, and AI."
              align="left"
            />
            <Accordion type="single" collapsible className="border-t border-border">
              {faqs.map((faq, index) => (
                <AccordionItem key={faq.question} value={`faq-${index}`}>
                  <AccordionTrigger className="py-5 text-base hover:no-underline">{faq.question}</AccordionTrigger>
                  <AccordionContent className="pr-8 text-sm leading-6 text-muted-foreground">{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="px-4 pb-24 sm:px-6 sm:pb-32">
          <div className="relative mx-auto max-w-6xl">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-x-6 -inset-y-8 rounded-[2.5rem] bg-primary/20 opacity-40 blur-3xl"
            />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-primary/25 bg-card/60 px-6 py-16 text-center shadow-glow backdrop-blur-xl sm:px-12 sm:py-24">
              <div aria-hidden className="mesh-bg pointer-events-none absolute inset-0 opacity-50" />
              <div
                aria-hidden
                className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-full bg-primary/25 blur-3xl"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-full bg-accent/20 blur-3xl"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent"
              />

              <div className="relative mx-auto max-w-3xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Free to start, no credit card
                </span>
                <h2 className="mt-6 bg-gradient-to-b from-foreground to-foreground/65 bg-clip-text text-4xl font-bold leading-[1.1] tracking-tight text-transparent sm:text-6xl">
                  Make every link work harder.
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
                  Create, brand, share, and understand your entire link presence from one place.
                </p>
                <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button size="lg" className="h-12 w-full gap-2 px-7 sm:w-auto" asChild>
                    <Link to={user ? "/dashboard" : "/signup"}>
                      {user ? "Open dashboard" : "Sign up free"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" className="h-12 w-full px-7 sm:w-auto" asChild>
                    <a href="#pricing">See pricing</a>
                  </Button>
                </div>
                <p className="mt-6 text-xs text-muted-foreground/80">
                  Unlimited short links, analytics, and bio pages on the free plan.
                </p>
              </div>
            </div>
          </div>
        </section>

      </main>

      <MarketingFooter user={user} />
    </div>
  );
}

function MarketingHeader({ user }: { user: unknown }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary"><Link2 className="h-4 w-4" /></span>
          <span>Lcinoly</span>
        </Link>
        <nav aria-label="Homepage" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <a href="#features" className="transition-colors hover:text-foreground">Features</a>
          <a href="#compare" className="transition-colors hover:text-foreground">Compare</a>
          <a href="#pricing" className="transition-colors hover:text-foreground">Pricing</a>
          <a href="#faq" className="transition-colors hover:text-foreground">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Button size="sm" asChild><Link to="/dashboard">Dashboard</Link></Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" className="hidden sm:inline-flex" asChild><Link to="/login">Log in</Link></Button>
              <Button size="sm" asChild><Link to="/signup">Sign up free</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function ProductFlow() {
  return (
    <div className="relative mx-auto w-full max-w-xl" aria-label="Lcinoly product workflow illustration">
      <div className="premium-card overflow-hidden p-4 sm:p-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2 text-sm font-medium"><CircleDot className="h-4 w-4 text-chart-3" />Link workspace</div>
          <span className="text-xs text-muted-foreground">Live</span>
        </div>
        <div className="mt-5 rounded-lg border border-border bg-background/80 p-4">
          <p className="text-xs text-muted-foreground">Destination</p>
          <div className="mt-2 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15"><Link2 className="h-4 w-4 text-primary" /></div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">yourbrand.com/latest-launch</p><p className="mt-1 text-xs text-muted-foreground">lcinoly.link/launch</p></div>
            <Badge className="bg-chart-3/15 text-chart-3 shadow-none hover:bg-chart-3/15">Active</Badge>
          </div>
        </div>
        <div className="relative my-5 flex h-8 items-center justify-center">
          <div className="absolute h-px w-2/3 bg-border" />
          <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-primary/30 bg-background text-primary"><RouteIcon className="h-4 w-4" /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium">Click signals</span><BarChart3 className="h-4 w-4 text-chart-2" /></div>
            <p className="mt-4 text-3xl font-bold">2,847</p>
            <p className="mt-1 text-xs text-muted-foreground">Visitors across 34 cities</p>
            <div className="mt-5 flex h-14 items-end gap-1.5" aria-hidden>
              {[35, 58, 44, 76, 62, 95, 72, 88].map((height, i) => <span key={i} className="flex-1 rounded-sm bg-chart-2/70" style={{ height: `${height}%` }} />)}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <div className="flex items-center justify-between"><span className="text-xs font-medium">Bio page</span><ExternalLink className="h-4 w-4 text-chart-5" /></div>
            <div className="mx-auto mt-3 w-28 rounded-xl border border-border bg-background p-3 shadow-elegant">
              <div className="mx-auto h-8 w-8 rounded-full bg-primary/25" />
              <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-foreground/70" />
              <div className="mt-4 space-y-2"><div className="h-5 rounded bg-primary" /><div className="h-5 rounded border border-border bg-muted" /><div className="h-5 rounded border border-border bg-muted" /></div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-4 py-3 text-xs text-muted-foreground">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />AI suggested a sharper title, alias, and campaign caption.
        </div>
      </div>
    </div>
  );
}

type FeatureGroupProps = {
  title: string;
  intro: string;
  icon: LucideIcon;
  /** gradient background classes for the icon box */
  tone: string;
  /** accent text colour used by the icon and checkmarks */
  accent: string;
  /** gradient classes for the card's top accent line */
  line: string;
  span: string;
  features: string[];
};

function FeatureGroup({ title, intro, icon: Icon, tone, accent, line, span, features }: FeatureGroupProps) {
  return (
    <article
      className={`premium-card relative overflow-hidden border-border/80 bg-card p-7 shadow-elegant sm:p-9 ${span}`}
    >
      <span aria-hidden className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r ${line}`} />
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm ${tone} ${accent}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="mt-5 text-xl font-semibold sm:text-2xl">{title}</h3>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{intro}</p>
      <ul className="mt-6 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm leading-6"><Check className={`mt-1 h-3.5 w-3.5 shrink-0 ${accent}`} /><span>{feature}</span></li>
        ))}
      </ul>
    </article>
  );
}

function IconBox({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return <span className={`flex h-11 w-11 items-center justify-center rounded-lg ${tone}`}><Icon className="h-5 w-5" /></span>;
}

function SectionHeading({ eyebrow, title, description, align = "center" }: { eyebrow: string; title: string; description: string; align?: "center" | "left" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-xl"}>
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">{title}</h2>
      <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">{description}</p>
    </div>
  );
}

type ComparisonValue = "yes" | "partial" | "no";
const comparisonRows: Array<{ feature: string; values: ComparisonValue[] }> = [
  { feature: "URL shortening and custom aliases", values: ["yes", "yes", "yes", "yes", "partial"] },
  { feature: "Built-in link-in-bio builder", values: ["yes", "partial", "partial", "partial", "yes"] },
  { feature: "AI-assisted content and design", values: ["yes", "partial", "no", "partial", "partial"] },
  { feature: "Custom drag-and-drop analytics dashboard", values: ["yes", "no", "no", "no", "no"] },
  { feature: "Custom domains on current free plan", values: ["yes", "no", "partial", "no", "no"] },
  { feature: "Full current analytics on free plan", values: ["yes", "partial", "partial", "partial", "partial"] },
  { feature: "Redirect rules, pixels and conversion tracking", values: ["yes", "partial", "no", "partial", "partial"] },
  { feature: "AI-generated bio themes and avatars", values: ["yes", "no", "no", "no", "partial"] },
];

function ComparisonMark({ value }: { value: ComparisonValue }) {
  if (value === "yes") return <Check className="mx-auto h-5 w-5 text-chart-3" aria-label="Included" />;
  if (value === "partial") return <CircleDot className="mx-auto h-5 w-5 text-chart-4" aria-label="Limited or plan-dependent" />;
  return <Minus className="mx-auto h-5 w-5 text-muted-foreground" aria-label="Not included" />;
}

function ComparisonTable() {
  return (
    <div className="mt-14 overflow-x-auto rounded-xl border border-border bg-card shadow-elegant">
      {/* FACT-CHECK BEFORE PUBLISHING: Every competitor claim below is a reasonable placeholder based on general public knowledge. Verify every cell against Bitly, TinyURL, Rebrandly, Linktree, and Beacons' current public pricing/feature pages before launch. */}
      <table className="w-full min-w-[840px] border-collapse text-sm">
        <thead><tr className="border-b border-border bg-muted/40"><th className="w-[32%] p-4 text-left font-medium text-muted-foreground">Capability</th>{["Lcinoly", "Bitly", "TinyURL", "Rebrandly", "Linktree / Beacons"].map((name, index) => <th key={name} className={`p-4 text-center font-semibold ${index === 0 ? "bg-primary/10 text-primary" : ""}`}>{name}</th>)}</tr></thead>
        <tbody>{comparisonRows.map((row) => <tr key={row.feature} className="border-b border-border last:border-0"><th className="p-4 text-left font-medium">{row.feature}</th>{row.values.map((value, index) => <td key={`${row.feature}-${index}`} className={`p-4 text-center ${index === 0 ? "bg-primary/5" : ""}`}><ComparisonMark value={value} /></td>)}</tr>)}</tbody>
      </table>
      <div className="flex flex-wrap gap-5 border-t border-border px-4 py-3 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-chart-3" />Included</span><span className="flex items-center gap-1.5"><CircleDot className="h-4 w-4 text-chart-4" />Limited or plan-dependent</span><span className="flex items-center gap-1.5"><Minus className="h-4 w-4" />Not included</span></div>
    </div>
  );
}

function MarketingFooter({ user }: { user: unknown }) {
  return (
    <footer className="px-4 pb-10 pt-4 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-8 shadow-elegant backdrop-blur-xl sm:p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-primary/10 blur-[100px]"
        />

        <div className="relative z-10">
          <div className="mb-10 flex flex-col items-start gap-8 md:flex-row md:items-end md:justify-between">
            <div className="space-y-3">
              <Link to="/" className="flex items-center gap-2.5 font-semibold">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary-glow text-primary-foreground">
                  <Link2 className="h-4 w-4" />
                </span>
                <span
                  className="text-2xl font-bold tracking-tight"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  Lcinoly
                </span>
              </Link>
              <p
                className="max-w-[260px] text-sm leading-relaxed text-muted-foreground"
                style={{ fontFamily: "'DM Sans', sans-serif" }}
              >
                One platform for shorter links, stronger bio pages, and clearer growth signals.
              </p>
            </div>

            <nav
              aria-label="Footer"
              className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-medium"
              style={{ fontFamily: "'DM Sans', sans-serif" }}
            >
              <a href="#features" className="text-muted-foreground transition-colors duration-200 hover:text-primary">
                Features
              </a>
              <a href="#pricing" className="text-muted-foreground transition-colors duration-200 hover:text-primary">
                Pricing
              </a>
              <a href="#faq" className="text-muted-foreground transition-colors duration-200 hover:text-primary">
                FAQ
              </a>
              <Link
                to={user ? "/dashboard" : "/login"}
                className="text-muted-foreground transition-colors duration-200 hover:text-primary"
              >
                {user ? "Dashboard" : "Log in"}
              </Link>
            </nav>
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-border to-transparent" />

          <div
            className="mt-8 flex flex-col items-center gap-4 text-xs text-muted-foreground/80 md:flex-row md:justify-between"
            style={{ fontFamily: "'DM Sans', sans-serif" }}
          >
            <p className="tracking-wide">© {new Date().getFullYear()} Lcinoly. Built to make every link count.</p>

            <p className="tracking-wide">
              Lcinoly is built and maintained by{" "}
              <a
                href="https://lcino.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-foreground/90 transition-colors hover:text-primary"
              >
                LCINO
              </a>
            </p>

          </div>
        </div>
      </div>
    </footer>
  );
}

const featureGroups: FeatureGroupProps[] = [
  { title: "Smart Link Management", intro: "Fine-grained control for every destination, campaign, and audience.", icon: Link2, tone: "from-primary/30 to-primary/5", accent: "text-primary", line: "from-transparent via-primary/70 to-transparent", span: "lg:col-span-7", features: ["Custom short URLs, aliases and QR codes", "Passwords, expiration and scheduling", "Bulk CSV import, tags and folders", "Backup URL fallback and UTM builder", "Country, OS and browser redirect rules", "Cloaking and retargeting pixels", "Permanent 301 or temporary 302 redirects"] },
  { title: "Full Link-in-Bio Builder", intro: "Publish a page that feels like your brand, not a generic list of buttons.", icon: Palette, tone: "from-chart-3/30 to-chart-3/5", accent: "text-chart-3", line: "from-transparent via-chart-3/70 to-transparent", span: "lg:col-span-5", features: ["Multiple bio pages", "12 layouts and 14 themes", "AI theme generator", "Drag-and-drop content blocks", "Galleries, maps, embeds and email capture", "Donations, YouTube and RSS feeds", "Brand-color hover effects"] },
  { title: "Analytics That Actually Help", intro: "Move beyond a click total and understand what is working.", icon: BarChart3, tone: "from-chart-2/30 to-chart-2/5", accent: "text-chart-2", line: "from-transparent via-chart-2/70 to-transparent", span: "lg:col-span-5", features: ["Country and city-level geography", "Device, browser and OS breakdowns", "Unique visitors and language data", "Acquisition channels", "Conversion tracking and CSV export", "Custom drag-and-drop dashboards"] },
  { title: "Your Own Branded Domains", intro: "Keep trust and recognition attached to every link you share.", icon: Globe2, tone: "from-chart-5/30 to-chart-5/5", accent: "text-chart-5", line: "from-transparent via-chart-5/70 to-transparent", span: "lg:col-span-3", features: ["Unlimited custom domains", "Branded bio-page subdomains", "Per-domain settings"] },
  { title: "AI Built In, Not Bolted On", intro: "Useful suggestions appear inside the workflow, exactly when you need them.", icon: Bot, tone: "from-chart-4/30 to-chart-4/5", accent: "text-chart-4", line: "from-transparent via-chart-4/70 to-transparent", span: "lg:col-span-4", features: ["Suggested tags, aliases, titles and folders", "Bio descriptions and display names", "Generated avatars and themes", "Social captions and hashtags"] },
  { title: "Enterprise-Grade Trust & Safety", intro: "Guardrails for public links and the people who manage them.", icon: ShieldCheck, tone: "from-chart-3/30 to-chart-3/5", accent: "text-chart-3", line: "from-transparent via-chart-3/70 to-transparent", span: "lg:col-span-12", features: ["Automatic malicious-link scanning with Google Safe Browsing", "Rate limiting", "Role-based admin controls"] },
];

const proFeatures = [
  "Unlimited links and bio pages",
  "Advanced analytics with longer data retention",
  "Priority support with faster response times",
  "Team seats and client workspaces",
  "Higher AI generation limits",
];

const freeFeatures = ["Smart links, redirects and QR codes", "Bio pages, layouts and themes", "Complete current analytics and exports", "Custom domains and domain settings", "Built-in AI creation tools", "Security and safety controls"];

const audiences: Array<{ title: string; description: string; icon: LucideIcon; tone: string }> = [
  { title: "Affiliate marketers", description: "Organize campaigns, protect destinations, add UTMs, and see which channels and cities convert.", icon: MousePointerClick, tone: "bg-primary/15 text-primary" },
  { title: "Content creators", description: "Turn one bio link into a branded home for videos, feeds, donations, social profiles, and more.", icon: Users, tone: "bg-chart-5/15 text-chart-5" },
  { title: "Small businesses", description: "Share trustworthy branded links and understand customers without buying a stack of separate tools.", icon: Store, tone: "bg-chart-3/15 text-chart-3" },
  { title: "Agencies", description: "Separate brands with folders and domains, then shape reporting around what each client needs to see.", icon: BriefcaseBusiness, tone: "bg-chart-2/15 text-chart-2" },
];

const faqs = [
  { question: "Is Lcinoly really free?", answer: "Yes. Every feature currently available in Lcinoly is included free, with no active paywalls. A Pro plan is on the roadmap but is not available yet." },
  { question: "Can I use my own domain?", answer: "Yes. You can connect custom domains for short links, use branded bio-page subdomains, and manage settings for each domain." },
  { question: "Do you support Linktree-style bio pages?", answer: "Yes—and they go beyond a basic list of links. Build multiple pages with layouts, themes, drag-and-drop blocks, galleries, maps, embeds, email capture, donations, YouTube and RSS feeds." },
  { question: "Is my data safe?", answer: "Lcinoly includes automatic malicious-link scanning with Google Safe Browsing, rate limiting, and role-based controls. Security is treated as an ongoing product responsibility, not a one-time badge." },
  { question: "What AI features are included?", answer: "AI can suggest link titles, aliases, tags and folders; write bio descriptions and display names; generate avatars and themes; and help draft social captions and hashtags." },
];
