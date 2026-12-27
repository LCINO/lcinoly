/**
 * Facts about Lcinoly and the tools it is compared with, in one place, so the
 * home page and every guide always say the same thing.
 *
 * Read from each company's own pages where possible. When a price changes,
 * edit it here and update CHECKED.
 */
export const CHECKED = { iso: "2026-12-27", label: "27 December 2026" };

export type ToolId =
  | "lcinoly"
  | "bitly"
  | "rebrandly"
  | "shortio"
  | "dub"
  | "linktree"
  | "tinyurl"
  | "beacons"
  | "carrd";

export type Tool = {
  id: ToolId;
  name: string;
  url: string;
  /** Page the numbers come from. */
  source: string;
  bestFor: string;
  freePlan: string;
  paidFrom: string;
};

export const TOOLS: Record<ToolId, Tool> = {
  lcinoly: {
    id: "lcinoly",
    name: "Lcinoly",
    url: "https://lcinoly.lcino.com/",
    source: "/#pricing",
    bestFor: "Links, a bio page and analytics together, on the domain your website already uses",
    freePlan: "Every current feature, no monthly link cap (there is an hourly limit)",
    paidFrom: "No paid plan yet; Pro is planned at $12 a month",
  },
  bitly: {
    id: "bitly",
    name: "Bitly",
    url: "https://bitly.com/",
    source: "https://bitly.com/pages/pricing",
    bestFor: "Larger teams that want a well-known, established vendor",
    freePlan: "5 links, 2 QR codes and 2 pages a month, with ads",
    paidFrom: "$10 a month, billed yearly (Core)",
  },
  rebrandly: {
    id: "rebrandly",
    name: "Rebrandly",
    url: "https://www.rebrandly.com/",
    source: "https://www.rebrandly.com/pricing",
    bestFor: "Companies running many branded domains",
    freePlan: "10 links a month, 30 days of history",
    paidFrom: "$8 a month billed yearly, $11 monthly (Essentials)",
  },
  shortio: {
    id: "shortio",
    name: "Short.io",
    url: "https://short.io/",
    source: "https://short.io/pricing/",
    bestFor: "Developers and high click volumes on a dedicated short domain",
    freePlan: "1,000 links and 5 domains, 50,000 tracked clicks",
    paidFrom: "$5 a month (Hobby)",
  },
  dub: {
    id: "dub",
    name: "Dub",
    url: "https://dub.co/",
    source: "https://dub.co/pricing/links",
    bestFor: "Software companies tracking sign-ups, sales and partners",
    freePlan: "25 links a month, 1,000 tracked events, 30 days of history",
    paidFrom: "$30 a month (Pro)",
  },
  linktree: {
    id: "linktree",
    name: "Linktree",
    url: "https://linktr.ee/",
    source: "https://linktr.ee/s/pricing/",
    bestFor: "Creators who want a familiar bio page and nothing to set up",
    freePlan: "One bio page with unlimited basic links",
    paidFrom: "$7 a month billed yearly, $9 monthly (Starter)",
  },
  tinyurl: {
    id: "tinyurl",
    name: "TinyURL",
    url: "https://tinyurl.com/",
    source: "https://www.rebrandly.com/blog/tinyurl-pricing",
    bestFor: "A quick, anonymous short link with no account",
    freePlan: "30 links a month, no click statistics",
    paidFrom: "$9 a month billed yearly, $11 monthly (Pro)",
  },
  beacons: {
    id: "beacons",
    name: "Beacons",
    url: "https://beacons.ai/",
    source: "https://help.beacons.ai/en/articles/4695681",
    bestFor: "Creators who sell products and pitch brands from their bio",
    freePlan: "Bio page and store, 9% seller fee",
    paidFrom: "$10 a month (Creator)",
  },
  carrd: {
    id: "carrd",
    name: "Carrd",
    url: "https://carrd.co/",
    source: "https://carrd.co/docs/pro/plans",
    bestFor: "A designed one-page website rather than a list of links",
    freePlan: "Simple one-page sites on a carrd.co address",
    paidFrom: "$9 a year; $19 a year with your own domain",
  },
};

/** true = yes, false = no, text = the detail that matters. */
export type Cell = boolean | string;

export type CompareRow = { label: string; cells: Partial<Record<ToolId, Cell>> };

export const COMPARE_ROWS: CompareRow[] = [
  {
    label: "New links on the free plan",
    cells: {
      lcinoly: "No monthly cap",
      bitly: "5 a month",
      rebrandly: "10 a month",
      shortio: "1,000 in total",
      dub: "25 a month",
      linktree: "Unlimited, bio page only",
      tinyurl: "30 a month",
    },
  },
  {
    label: "Lowest paid price",
    cells: {
      lcinoly: "None needed",
      bitly: "$10, billed yearly",
      rebrandly: "$8, billed yearly",
      shortio: "$5",
      dub: "$30",
      linktree: "$7, billed yearly",
      tinyurl: "$9, billed yearly",
    },
  },
  {
    label: "Click history on the free plan",
    cells: {
      lcinoly: "1 year",
      bitly: false,
      rebrandly: "30 days",
      shortio: "First 50,000 clicks",
      dub: "30 days",
      linktree: "Not stated",
      tinyurl: false,
    },
  },
  {
    label: "Links on the domain your website already uses",
    cells: {
      lcinoly: true,
      bitly: "Separate domain",
      rebrandly: "Separate domain",
      shortio: "Separate domain",
      dub: "In a subfolder",
      linktree: false,
      tinyurl: "Not stated",
    },
  },
  {
    label: "Your own domain on the free plan",
    cells: {
      lcinoly: true,
      bitly: false,
      rebrandly: "1",
      shortio: "5",
      dub: "3",
      linktree: false,
      tinyurl: false,
    },
  },
  {
    label: "Send visitors by country or device",
    cells: {
      lcinoly: "Free",
      bitly: "Some paid plans",
      rebrandly: "From Professional",
      shortio: "Country from Hobby",
      dub: "From Pro",
      linktree: "Premium",
      tinyurl: "Not stated",
    },
  },
  {
    label: "Password on a link",
    cells: {
      lcinoly: "Free",
      bitly: "Not listed",
      rebrandly: "From Professional",
      shortio: "From Pro",
      dub: "From Pro",
      linktree: "Not listed",
      tinyurl: "Not stated",
    },
  },
  {
    label: "Bio page",
    cells: {
      lcinoly: "Free, several",
      bitly: "2 on Free",
      rebrandly: "1 on Free",
      shortio: "Simple posts",
      dub: "Not listed",
      linktree: "Core product",
      tinyurl: "Not stated",
    },
  },
  {
    label: "Works from Claude or ChatGPT (MCP)",
    cells: {
      lcinoly: true,
      bitly: true,
      rebrandly: true,
      shortio: true,
      dub: true,
      linktree: "Not stated",
      tinyurl: "Not stated",
    },
  },
];

export const HOME_COMPARE: ToolId[] = [
  "lcinoly",
  "bitly",
  "rebrandly",
  "shortio",
  "dub",
  "linktree",
];
