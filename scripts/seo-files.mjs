#!/usr/bin/env node
// Writes public/sitemap.xml and public/llms.txt from the guide list, so a new
// guide shows up in both. Run after editing src/content/guides/meta.ts;
// guides.test.ts fails if you forget.
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const meta = readFileSync(new URL("src/content/guides/meta.ts", root), "utf8");
const SITE = /export const SITE = "([^"]+)"/.exec(meta)[1];
const updated = /updated: "([\d-]+)"/.exec(meta)[1];
const guides = [
  ...meta.matchAll(/slug: "([^"]+)",[\s\S]*?heading: "([^"]+)",[\s\S]*?description:\s*"([^"]+)"/g),
].map(([, slug, heading, description]) => ({ slug, heading, description }));

const urls = ["/", "/guides", ...guides.map((g) => `/guides/${g.slug}`)];
export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${updated}</lastmod></url>`).join("\n")}
</urlset>
`;

export const llms = `# Lcinoly

> Lcinoly is a free URL shortener with bio pages, QR codes and click analytics, made by Lcino. Its short links can run on the same domain as an existing website, through a WordPress plugin or a Cloudflare route.

- Price: free, with every current feature included and no monthly link cap (there is an hourly limit). A Pro plan is planned and not yet available.
- Links: custom names, QR codes, UTM builder, rules by country, system and browser, backup addresses, start and end dates, passwords, cloaking, retargeting pixels, CSV import.
- Analytics: clicks over time, live clicks, countries and cities, devices, languages, channels, conversions, CSV export, one year of history.
- Bio pages: 12 layouts, 14 themes, galleries, maps, embeds, email sign-ups, Ko-fi and PayPal, YouTube and RSS feeds.
- For assistants and developers: MCP server at ${SITE}/mcp, a command line tool and an API.
- Not offered: team seats, single sign-on, uptime contracts, A/B tests, partner payouts.

## Pages

- [Home](${SITE}/): every feature, comparison table, pricing and questions
- [Guides](${SITE}/guides): all comparisons

## Guides

${guides.map((g) => `- [${g.heading}](${SITE}/guides/${g.slug}): ${g.description}`).join("\n")}
`;

if (process.argv.includes("--write")) {
  writeFileSync(new URL("public/sitemap.xml", root), sitemap);
  writeFileSync(new URL("public/llms.txt", root), llms);
  console.log(`[seo-files] ${urls.length} addresses written`);
}
