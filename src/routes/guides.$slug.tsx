import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { CompareTable, GuideGrid } from "@/components/marketing/parts";
import { ARTICLES } from "@/content/guides/articles";
import { SITE, guideBySlug, guideUrl } from "@/content/guides/meta";
import { TOOLS } from "@/content/tools";
import { faqSchema, jsonLd, pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/guides/$slug")({
  beforeLoad: ({ params }) => {
    if (!guideBySlug(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const guide = guideBySlug(params.slug);
    if (!guide) return {};
    const url = guideUrl(guide.slug);
    return {
      ...pageMeta({
        title: guide.title,
        description: guide.description,
        url,
        type: "article",
      }),
      scripts: [
        jsonLd({
          "@graph": [
            {
              "@type": "Article",
              "@id": `${url}#article`,
              headline: guide.heading,
              description: guide.description,
              image: `${SITE}/og.png`,
              datePublished: guide.published,
              dateModified: guide.updated,
              mainEntityOfPage: url,
              inLanguage: "en",
              author: { "@type": "Organization", name: "Lcino", url: "https://lcino.com/" },
              publisher: { "@type": "Organization", name: "Lcino", url: "https://lcino.com/" },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Lcinoly", item: `${SITE}/` },
                { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE}/guides` },
                { "@type": "ListItem", position: 3, name: guide.short, item: url },
              ],
            },
            {
              "@type": "ItemList",
              name: guide.heading,
              itemListElement: guide.ranking.map((id, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: TOOLS[id].name,
                url: `${url}#${id}`,
              })),
            },
            faqSchema(ARTICLES[guide.slug].faqs),
          ],
        }),
      ],
    };
  },
  component: GuidePage,
});

function GuidePage() {
  const guide = guideBySlug(Route.useParams().slug)!;
  const { intro: Intro, body: Body, faqs, tableTools } = ARTICLES[guide.slug];
  const date = new Date(`${guide.updated}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <MarketingShell>
      <main className="px-4 pb-24 sm:px-6">
        <article className="mx-auto max-w-6xl">
          <header className="max-w-3xl pb-10 pt-10 sm:pt-16">
            <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
              <Link to="/" className="hover:text-foreground">
                Lcinoly
              </Link>
              <span className="mx-2">/</span>
              <Link to="/guides" className="hover:text-foreground">
                Guides
              </Link>
            </nav>
            <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
              {guide.heading}
            </h1>
            <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
              By{" "}
              <a href="https://lcino.com/" className="underline underline-offset-4">
                Lcino
              </a>
              , the maker of Lcinoly. Updated <time dateTime={guide.updated}>{date}</time>. Our own
              tool is on this list, so we name its limits as well and link to the source of every
              price.
            </p>
          </header>

          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-16">
            <div className="guide-prose min-w-0">
              <Intro />
              <h2 id="compare">{tableTools.length} tools side by side</h2>
              <CompareTable tools={tableTools} caption={`${guide.short}: feature comparison`} />
              <Body />
              <h2 id="faq">Questions people ask</h2>
              {faqs.map((f) => (
                <section key={f.question} className="!mt-7">
                  <h3 className="text-lg font-semibold leading-snug tracking-[-0.01em]">
                    {f.question}
                  </h3>
                  <p className="mt-2 text-muted-foreground">{f.answer}</p>
                </section>
              ))}
            </div>

            <aside className="hidden lg:block">
              <nav aria-label="On this page" className="sticky top-24 text-sm">
                <p className="font-medium">On this page</p>
                <ol className="mt-4 space-y-2.5 border-l border-border text-muted-foreground [&_a:hover]:text-foreground [&_a]:block [&_a]:pl-4">
                  <li>
                    <a href="#short-answer">The short answer</a>
                  </li>
                  <li>
                    <a href="#compare">Side by side</a>
                  </li>
                  {guide.ranking.map((id, i) => (
                    <li key={id}>
                      <a href={`#${id}`}>
                        {i + 1}. {TOOLS[id].name}
                      </a>
                    </li>
                  ))}
                  <li>
                    <a href="#faq">Questions</a>
                  </li>
                </ol>
                <Button className="mt-8 w-full" asChild>
                  <Link to="/signup">Try Lcinoly free</Link>
                </Button>
              </nav>
            </aside>
          </div>
        </article>

        <section className="mx-auto mt-24 max-w-6xl rounded-3xl bg-primary p-8 text-primary-foreground sm:p-12">
          <div className="flex flex-col items-start gap-7 lg:flex-row lg:items-center lg:justify-between">
            <h2 className="max-w-xl text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">
              Try it with one link and see if it suits you
            </h2>
            <div className="flex flex-wrap gap-3">
              <Button size="lg" className="bg-ink text-paper hover:bg-ink/85" asChild>
                <Link to="/signup">
                  Start free <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="ghost" className="hover:bg-ink/10 hover:text-ink" asChild>
                <Link to="/" hash="features">
                  See every feature
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-24 max-w-6xl">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
            More comparisons
          </h2>
          <GuideGrid except={guide.slug} className="mt-8" />
        </section>
      </main>
    </MarketingShell>
  );
}
