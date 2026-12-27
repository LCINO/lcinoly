import type { MiniId } from "@/components/landing/mini-visuals";
import type { ToolId } from "@/content/tools";

export const SITE = "https://lcinoly.lcino.com";

export type GuideSlug =
  | "best-url-shorteners"
  | "best-bitly-alternatives"
  | "best-rebrandly-alternatives"
  | "best-short-io-alternatives"
  | "best-dub-alternatives"
  | "best-linktree-alternatives";

export type GuideMeta = {
  slug: GuideSlug;
  /** Browser and search title. */
  title: string;
  /** Heading on the page. */
  heading: string;
  /** Short name for links from other pages. */
  short: string;
  description: string;
  /** Tools ranked in the guide, in order. */
  ranking: ToolId[];
  /** The tool people want to replace, for "alternative" guides. */
  about?: ToolId;
  visual: MiniId;
  published: string;
  updated: string;
};

const DATE = { published: "2026-12-27", updated: "2026-12-27" };

export const GUIDES: GuideMeta[] = [
  {
    slug: "best-url-shorteners",
    title: "Best URL Shorteners in 2027: 7 Tools Compared",
    heading: "The 7 best URL shorteners in 2027",
    short: "Best URL shorteners",
    description:
      "Seven URL shorteners compared on free limits, price, own domains, click data and bio pages: Lcinoly, Short.io, Bitly, Dub, Rebrandly, Linktree and TinyURL.",
    ranking: ["lcinoly", "shortio", "bitly", "dub", "rebrandly", "linktree", "tinyurl"],
    visual: "rules",
    ...DATE,
  },
  {
    slug: "best-bitly-alternatives",
    title: "5 Best Bitly Alternatives in 2027 (Free and Paid)",
    heading: "The 5 best Bitly alternatives in 2027",
    short: "Best Bitly alternatives",
    description:
      "Bitly's free plan allows 5 links a month and shows ads before your page. Five Bitly alternatives compared on limits, price, domains and click data.",
    ranking: ["lcinoly", "shortio", "dub", "rebrandly", "tinyurl"],
    about: "bitly",
    visual: "chart",
    ...DATE,
  },
  {
    slug: "best-rebrandly-alternatives",
    title: "5 Best Rebrandly Alternatives in 2027",
    heading: "The 5 best Rebrandly alternatives in 2027",
    short: "Best Rebrandly alternatives",
    description:
      "Five Rebrandly alternatives for branded links: what each free plan includes, when routing and passwords start to cost money, and how domains work.",
    ranking: ["lcinoly", "shortio", "dub", "bitly", "tinyurl"],
    about: "rebrandly",
    visual: "domains",
    ...DATE,
  },
  {
    slug: "best-short-io-alternatives",
    title: "5 Best Short.io Alternatives in 2027",
    heading: "The 5 best Short.io alternatives in 2027",
    short: "Best Short.io alternatives",
    description:
      "Short.io has a generous free plan, so when does switching make sense? Five Short.io alternatives compared on domains, bio pages, routing and price.",
    ranking: ["lcinoly", "dub", "rebrandly", "bitly", "tinyurl"],
    about: "shortio",
    visual: "domain",
    ...DATE,
  },
  {
    slug: "best-dub-alternatives",
    title: "5 Best Dub.co Alternatives in 2027",
    heading: "The 5 best Dub alternatives in 2027",
    short: "Best Dub alternatives",
    description:
      "Dub is built for software companies and starts at $30 a month. Five Dub.co alternatives for creators, marketers and small teams, compared fairly.",
    ranking: ["lcinoly", "shortio", "rebrandly", "bitly", "tinyurl"],
    about: "dub",
    visual: "conversions",
    ...DATE,
  },
  {
    slug: "best-linktree-alternatives",
    title: "5 Best Linktree Alternatives in 2027 (Own Domain, Free)",
    heading: "The 5 best Linktree alternatives in 2027",
    short: "Best Linktree alternatives",
    description:
      "Linktree cannot use your own domain on any plan. Five Linktree alternatives compared on domains, seller fees, design, short links and price.",
    ranking: ["lcinoly", "beacons", "carrd", "bitly", "shortio"],
    about: "linktree",
    visual: "layouts",
    ...DATE,
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guideUrl = (slug: string) => `${SITE}/guides/${slug}`;

/** The guide about replacing a given tool, if there is one. */
export const guideAbout = (id: ToolId) => GUIDES.find((g) => g.about === id);
