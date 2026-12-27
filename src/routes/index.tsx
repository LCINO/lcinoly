import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BriefcaseBusiness,
  MousePointerClick,
  Store,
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
import { FEATURE_COUNT, FEATURE_GROUPS, type FeatureGroup } from "@/components/landing/features";
import { MiniVisual } from "@/components/landing/mini-visuals";
import { RouteScene } from "@/components/landing/RouteScene";
import { RulesVisual } from "@/components/landing/RulesVisual";
import {
  AgentVisual,
  AnalyticsVisual,
  DomainVisual,
  PhoneVisual,
} from "@/components/landing/visuals";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import {
  Accent,
  CheckList,
  CompareTable,
  GuideGrid,
  SectionHeading,
} from "@/components/marketing/parts";
import { SITE } from "@/content/guides/meta";
import { HOME_COMPARE } from "@/content/tools";
import { faqSchema, jsonLd, pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

const TITLE = "Lcinoly: Free URL Shortener for Your Own Domain";
const DESCRIPTION =
  "Free URL shortener with bio pages, QR codes and click analytics. Put short links on the domain your website already uses and send each visitor to the right page.";

export const Route = createFileRoute("/")({
  head: () => ({
    ...pageMeta({ title: TITLE, description: DESCRIPTION, url: `${SITE}/` }),
    scripts: [
      jsonLd({
        "@graph": [
          {
            "@type": "Organization",
            "@id": "https://lcino.com/#organization",
            name: "Lcino",
            url: "https://lcino.com/",
          },
          {
            "@type": "WebSite",
            "@id": `${SITE}/#website`,
            name: "Lcinoly",
            url: `${SITE}/`,
            publisher: { "@id": "https://lcino.com/#organization" },
          },
          {
            "@type": "SoftwareApplication",
            "@id": `${SITE}/#app`,
            name: "Lcinoly",
            url: `${SITE}/`,
            description: DESCRIPTION,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            image: `${SITE}/og.png`,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            featureList: FEATURE_GROUPS.flatMap((g) => g.items.map((i) => i.title)),
            publisher: { "@id": "https://lcino.com/#organization" },
          },
          faqSchema(FAQS),
        ],
      }),
    ],
  }),
  component: Index,
});

function Index() {
  const { user } = useAuth();
  const primaryTo = user ? "/dashboard" : "/signup";

  return (
    <MarketingShell>
      <main>
        <section className="relative px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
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

        <FeatureMarquee />

        <section className="px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <div>
              <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                What is Lcinoly?
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Lcinoly is a free URL shortener that also builds bio pages and measures clicks. Its
                short links can run on the same domain as your website, so you do not need to buy a
                second one. It is made by Lcino.
              </p>
            </div>
            <dl className="divide-y divide-border border-y border-border text-[15px]">
              {FACTS.map(([term, text]) => (
                <div key={term} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-6">
                  <dt className="font-medium">{term}</dt>
                  <dd className="text-muted-foreground">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="features" className="scroll-mt-16 px-4 pb-24 sm:px-6 sm:pb-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  All {FEATURE_COUNT} features, <Accent>none locked</Accent>
                </>
              }
            >
              Each one is live today and included in the free account.
              <span className="hidden [@media(hover:hover)]:inline">
                {" "}
                Move over a card to see it work.
              </span>
            </SectionHeading>
            <div className="mt-14 space-y-20 sm:mt-20 sm:space-y-28">
              {FEATURE_GROUPS.map((g) => (
                <FeatureGroupSection key={g.id} group={g} />
              ))}
            </div>
          </div>
        </section>

        {/* What the tools we compare with cannot do, so it gets its own room. */}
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
                stay as they are, and only your short links go through us. Bitly, Rebrandly and
                Short.io each ask for a separate domain or subdomain.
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
          <div className="mx-auto max-w-6xl space-y-24 sm:space-y-32">
            <DeepDive
              title="One link for every visitor"
              text="You print one address, or say it once in a video. Lcinoly looks at where the visitor is and what they are using, then opens the page you chose for them."
              points={[
                "Combine country, operating system and browser in one rule",
                "The most specific rule wins, and everyone else gets your main page",
                "Edit the rules at any time without changing the link",
              ]}
            >
              <RulesVisual />
            </DeepDive>
            <DeepDive
              flip
              title="Numbers you can act on"
              text="A click count tells you a link is popular. Lcinoly also shows which city, channel and device it is popular with, and whether those people signed up."
              points={[
                "Unique visitors counted apart from repeat clicks",
                "One year of click history",
                "Export any period as CSV for your own reports",
              ]}
            >
              <div className="premium-card shadow-pop rounded-3xl p-6 sm:p-8">
                <AnalyticsVisual />
              </div>
            </DeepDive>
            <DeepDive
              title="A bio page people recognise as yours"
              text="Publish a page for your videos, shop and socials at yourname.com/you. It shares the domain, the analytics and the media library with your short links."
              points={[
                "Link buttons are tracked like any other short link",
                "Several pages in one account, each with its own design",
                "No Lcinoly fee on Ko-fi or PayPal donations",
              ]}
            >
              <PhoneVisual />
            </DeepDive>
            <DeepDive
              flip
              title="Ask for a link instead of making one"
              text="Connect Lcinoly to Claude, ChatGPT or another assistant that supports MCP. It can create, find and change your links, and tell you how they are doing."
              points={[
                "Sign in once in the browser, with no key to copy",
                "Assistants are told to ask you before deleting a link",
                "The same tools work from a terminal and through the API",
              ]}
            >
              <AgentVisual />
            </DeepDive>
          </div>
        </section>

        <section
          id="compare"
          className="scroll-mt-16 border-t border-border bg-surface px-4 py-24 sm:px-6 sm:py-32"
        >
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  How it compares, <Accent>line by line</Accent>
                </>
              }
            >
              Most of what other tools sell as an upgrade is part of the free account here. Pick a
              name in the table to read the full comparison.
            </SectionHeading>
            <div className="mt-12">
              <CompareTable
                tools={HOME_COMPARE}
                caption="Lcinoly compared with Bitly, Rebrandly, Short.io, Dub and Linktree"
              />
            </div>
            <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-16">
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Choose Lcinoly if you</h3>
                <CheckList
                  className="mt-5 text-base"
                  items={[
                    "want short links on the domain your website already uses",
                    "need routing, passwords and pixels without paying for a plan",
                    "would like links, a bio page and analytics in one account",
                    "let an AI assistant handle small jobs",
                  ]}
                />
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Choose another tool if you</h3>
                <ul className="mt-5 list-disc space-y-3 pl-5 text-base text-muted-foreground marker:text-muted-foreground/50">
                  <li>need team seats, SSO or a contract with guaranteed uptime</li>
                  <li>create thousands of links an hour through an API</li>
                  <li>pay partners and commissions from the same tool</li>
                  <li>want a vendor with a long track record; Lcinoly is new</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="guides" className="scroll-mt-16 px-4 py-24 sm:px-6 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              title={
                <>
                  Compare before <Accent>you choose</Accent>
                </>
              }
            >
              Full comparisons with prices, limits and the cases where another tool is the better
              pick.
            </SectionHeading>
            <GuideGrid className="mt-12" />
          </div>
        </section>

        <section className="border-t border-border px-4 py-24 sm:px-6 sm:py-32">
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
            {/* Answers stay in the page while closed, so search engines can read them. */}
            <Accordion
              type="single"
              collapsible
              className="border-t border-border [&_[role=region][data-state=closed]]:hidden"
            >
              {FAQS.map((faq, index) => (
                <AccordionItem key={faq.question} value={`faq-${index}`}>
                  <AccordionTrigger className="py-5 text-left text-base hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent
                    forceMount
                    className="max-w-2xl pr-8 text-base leading-relaxed text-muted-foreground"
                  >
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="px-4 pb-20 sm:px-6">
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
    </MarketingShell>
  );
}

function FeatureMarquee() {
  const names = FEATURE_GROUPS.flatMap((g) => g.items.map((i) => i.title));
  return (
    <div
      aria-hidden
      className="marquee-row mask-fade-x overflow-hidden border-y border-border py-4"
    >
      <div className="animate-marquee flex w-max [animation-duration:90s]">
        {[...names, ...names].map((name, i) => (
          <span
            key={i}
            className="flex items-center whitespace-nowrap text-sm text-muted-foreground"
          >
            {name}
            <span className="mx-7 h-1.5 w-1.5 rounded-full bg-primary" />
          </span>
        ))}
      </div>
    </div>
  );
}

function FeatureGroupSection({ group }: { group: FeatureGroup }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <h3 className="text-2xl font-semibold tracking-[-0.025em]">{group.title}</h3>
        <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">{group.intro}</p>
      </div>
      {/* A swipeable row on phones, a grid from tablets up. */}
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto [scrollbar-width:none] max-sm:-mx-4 max-sm:scroll-px-4 max-sm:px-4 max-sm:pb-4 sm:grid sm:grid-cols-2 sm:overflow-visible xl:grid-cols-3">
        {group.items.map((item) => (
          <article
            key={item.title}
            className="premium-card tilt-card group flex flex-col rounded-2xl p-3 max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-start max-sm:text-center"
          >
            <MiniVisual id={item.visual} />
            <div className="px-2 pb-3 pt-4">
              <h4 className="font-semibold tracking-[-0.01em]">{item.title}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function DeepDive({
  title,
  text,
  points,
  flip,
  children,
}: {
  title: string;
  text: string;
  points: string[];
  flip?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
      <div className={cn(flip && "lg:order-2")}>
        <h2 className="text-balance text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
          {title}
        </h2>
        <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{text}</p>
        <CheckList items={points} className="mt-7 text-base" />
      </div>
      <div className="min-w-0 [perspective:1400px]">
        <div
          className={cn(
            flip
              ? "lg:[transform:rotateY(6deg)_rotateX(2deg)]"
              : "lg:[transform:rotateY(-6deg)_rotateX(2deg)]",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const FACTS: Array<[string, string]> = [
  ["What it does", "Short links, QR codes, bio pages, click analytics"],
  ["Price", "Free. A paid Pro plan is planned but not open yet"],
  ["Your domain", "A separate short domain, a subdomain, or the one your website is on"],
  ["Made for", "Creators, affiliate marketers, small businesses and agencies"],
  ["Works with", "WordPress, Cloudflare, Claude, ChatGPT, a command line tool and an API"],
];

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
    question: "What is the best free alternative to Bitly?",
    answer:
      "It depends on what you need. Lcinoly is free with no monthly link cap, and it includes your own domain, routing rules and a year of click history, which Bitly's free plan does not. Short.io also has a strong free plan if you have a separate short domain. Our Bitly guide compares five options.",
  },
  {
    question: "Is Lcinoly really free?",
    answer:
      "Yes. Every feature on this page is included free, with no card needed. To stop abuse, there is a limit on how many links you can create in an hour. A Pro plan is planned but is not available yet.",
  },
  {
    question: "Can I use the domain my website is already on?",
    answer:
      "Yes. Your home page and deeper pages stay with your website, and only your short links are answered by Lcinoly. WordPress sites use our plugin, and any site behind Cloudflare can use a small route. You can also connect a separate short domain.",
  },
  {
    question: "Will short links slow down or break my website?",
    answer:
      "Your home page and deeper pages go straight to your site. Only a single word after your domain is checked for a short link, and if there is none, or Lcinoly cannot be reached, your site answers as usual. Just avoid giving a link the same name as one of your pages.",
  },
  {
    question: "Can I change where a link goes after I share it?",
    answer:
      "Yes. Edit the destination at any time and the short link and its QR code stay the same, so printed codes keep working.",
  },
  {
    question: "Can I build a bio page like Linktree?",
    answer:
      "Yes. You can publish several pages, each with its own layout and theme, and add galleries, maps, embeds, email sign-ups, donations, YouTube and RSS feeds. Unlike Linktree, the page can live on your own domain.",
  },
  {
    question: "Can I use it from Claude or ChatGPT?",
    answer:
      "Yes. Add the Lcinoly MCP server to your assistant and it can create links, change them and read their statistics for you. There is also a command line tool and an API.",
  },
  {
    question: "Can I move my links from another tool?",
    answer:
      "Yes. Export them as a CSV file and import it with the same aliases. If the old links were on your own domain, connect that domain to Lcinoly and they keep working.",
  },
  {
    question: "Is my data safe?",
    answer:
      "Links are checked with Google Safe Browsing, sign-ups and redirects are rate limited, and we do not store visitors' IP addresses, only a scrambled code used to count unique visits.",
  },
];
