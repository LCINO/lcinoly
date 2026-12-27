import type { MiniId } from "./mini-visuals";

export type FeatureGroup = {
  id: string;
  title: string;
  intro: string;
  items: Array<{ visual: MiniId; title: string; text: string }>;
};

/** Everything Lcinoly does today. Add a feature here only once it is live. */
export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "create",
    title: "Create",
    intro: "Make a link worth sharing, one at a time or a whole spreadsheet at once.",
    items: [
      {
        visual: "alias",
        title: "Names you choose",
        text: "Pick the word after the slash, in any language, or even an emoji. Leave it blank for a short random one.",
      },
      {
        visual: "qr",
        title: "QR codes in your colours",
        text: "Every link has one. Change the colours, add your logo and download it as PNG or SVG for print.",
      },
      {
        visual: "preview",
        title: "Your own share preview",
        text: "Set the title, text and image people see when the link is posted, with a different one per network if you like.",
      },
      {
        visual: "ai",
        title: "Titles and tags by AI",
        text: "One click suggests a title, tags and a short name from the page you are linking to.",
      },
      {
        visual: "utm",
        title: "UTM builder",
        text: "Fill in source, medium and campaign once. They are added to the address on every click.",
      },
      {
        visual: "csv",
        title: "CSV import",
        text: "Bring a list of links from another tool or a spreadsheet, aliases included.",
      },
    ],
  },
  {
    id: "route",
    title: "Route",
    intro: "Decide where each visitor lands, and change your mind after the link is out.",
    items: [
      {
        visual: "rules",
        title: "Rules by visitor",
        text: "Send people to different pages by country, operating system and browser, from the same link.",
      },
      {
        visual: "backup",
        title: "Backup addresses",
        text: "Add up to two spare pages. If your main page is down, visitors go to the next one.",
      },
      {
        visual: "schedule",
        title: "Start and end dates",
        text: "Set a link to open on launch day and to stop when the offer ends.",
      },
      {
        visual: "redirect",
        title: "301 or 302",
        text: "Choose a permanent redirect for pages that have moved, or a temporary one for campaigns.",
      },
      {
        visual: "cloak",
        title: "Keep your address in view",
        text: "Show the page under your own short address, with your banner and button on top.",
      },
      {
        visual: "pixels",
        title: "Retargeting pixels",
        text: "Add Meta Pixel, Google Ads or GA4 to a link and reach the people who clicked it again.",
      },
    ],
  },
  {
    id: "protect",
    title: "Protect and organise",
    intro: "Keep links safe to click and easy to find when there are hundreds of them.",
    items: [
      {
        visual: "password",
        title: "Passwords",
        text: "Ask for a password before the page opens. Repeated wrong guesses are slowed down.",
      },
      {
        visual: "safety",
        title: "Safety checks",
        text: "Destinations are checked with Google Safe Browsing, and heavy automated traffic is limited.",
      },
      {
        visual: "folders",
        title: "Folders and tags",
        text: "Keep channels, clients and campaigns apart, then filter by any of them.",
      },
    ],
  },
  {
    id: "measure",
    title: "Measure",
    intro: "See who clicked, where they came from and what they did next.",
    items: [
      {
        visual: "chart",
        title: "Clicks over time",
        text: "Total and unique clicks by day, month, quarter or year, for one link or all of them.",
      },
      {
        visual: "live",
        title: "Clicks as they happen",
        text: "Watch new clicks arrive with their city and device while a campaign is running.",
      },
      {
        visual: "map",
        title: "World map",
        text: "Countries and cities on one map, so you know which places respond.",
      },
      {
        visual: "devices",
        title: "Devices and languages",
        text: "Phone, tablet or desktop, which browser, and which language visitors read in.",
      },
      {
        visual: "channels",
        title: "Where clicks come from",
        text: "Visits grouped into search, social, referral and direct, so you can compare channels.",
      },
      {
        visual: "conversions",
        title: "Conversions",
        text: "Add a small snippet to your thank-you page and see which links lead to sign-ups or sales.",
      },
      {
        visual: "widgets",
        title: "A dashboard you arrange",
        text: "Choose from 18 widgets, resize them and drag them into the order you check each morning.",
      },
      {
        visual: "summary",
        title: "A summary in words",
        text: "AI reads your numbers for the period and tells you what changed.",
      },
    ],
  },
  {
    id: "bio",
    title: "Bio pages",
    intro: "One page for everything you do, on the same domain as your links.",
    items: [
      {
        visual: "layouts",
        title: "12 layouts, 14 themes",
        text: "From a plain list to a bento grid. Publish several pages, each with its own look.",
      },
      {
        visual: "blocks",
        title: "More than buttons",
        text: "Add galleries, maps, Ko-fi and PayPal donations, and YouTube, Spotify or Vimeo players.",
      },
      {
        visual: "email",
        title: "Email sign-ups",
        text: "Collect subscribers on the page itself and see the list in your dashboard.",
      },
      {
        visual: "feeds",
        title: "Pages that update themselves",
        text: "Show your latest YouTube videos or RSS posts without editing the page.",
      },
      {
        visual: "theme",
        title: "A look made by AI",
        text: "Describe the mood and get a colour theme, a profile picture and a short description.",
      },
      {
        visual: "media",
        title: "Media library",
        text: "Upload an image once and use it on any page or link preview.",
      },
    ],
  },
  {
    id: "connect",
    title: "Connect",
    intro: "Use your own name, and the tools you already work in.",
    items: [
      {
        visual: "domain",
        title: "The domain your site is on",
        text: "Short links work beside a live website, through a WordPress plugin or a Cloudflare route.",
      },
      {
        visual: "domains",
        title: "Several domains",
        text: "Add a domain for each brand or client and choose one for every link.",
      },
      {
        visual: "mcp",
        title: "Claude, ChatGPT and others",
        text: "Connect the MCP server and ask your assistant to create links or read their numbers.",
      },
      {
        visual: "cli",
        title: "Command line and API",
        text: "Shorten from a terminal or your own script, with the same account.",
      },
      {
        visual: "install",
        title: "Installs like an app",
        text: "Add Lcinoly to your phone's home screen or your desktop and open it in its own window.",
      },
    ],
  },
];

export const FEATURE_COUNT = FEATURE_GROUPS.reduce((n, g) => n + g.items.length, 0);
