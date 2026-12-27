import { createFileRoute } from "@tanstack/react-router";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { Accent, GuideGrid } from "@/components/marketing/parts";
import { GUIDES, SITE, guideUrl } from "@/content/guides/meta";
import { jsonLd, pageMeta } from "@/lib/seo";

const TITLE = "URL Shortener Guides and Comparisons | Lcinoly";
const DESCRIPTION =
  "Plain comparisons of URL shorteners and link in bio tools: prices, free limits, domains and click data for Bitly, Rebrandly, Short.io, Dub, Linktree and more.";

export const Route = createFileRoute("/guides/")({
  head: () => ({
    ...pageMeta({ title: TITLE, description: DESCRIPTION, url: `${SITE}/guides` }),
    scripts: [
      jsonLd({
        "@type": "CollectionPage",
        name: TITLE,
        url: `${SITE}/guides`,
        hasPart: GUIDES.map((g) => ({
          "@type": "Article",
          headline: g.heading,
          url: guideUrl(g.slug),
        })),
      }),
    ],
  }),
  component: Guides,
});

function Guides() {
  return (
    <MarketingShell>
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
          Find the link tool that <Accent>fits you</Accent>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          We make Lcinoly, so it is on these lists. Each guide also says where another tool is the
          better choice, and links to the source of its prices.
        </p>
        <GuideGrid className="mt-12" />
      </main>
    </MarketingShell>
  );
}
