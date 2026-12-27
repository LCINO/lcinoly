import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TOOLS } from "@/content/tools";
import { ARTICLES } from "./articles";
import { GUIDES, guideUrl } from "./meta";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("guides", () => {
  it.each(GUIDES)("$slug is complete and fits search results", (guide) => {
    expect(guide.title.length).toBeLessThanOrEqual(60);
    expect(guide.description.length).toBeGreaterThan(110);
    expect(guide.description.length).toBeLessThanOrEqual(160);
    expect(guide.ranking.every((id) => TOOLS[id])).toBe(true);
    expect(ARTICLES[guide.slug].faqs.length).toBeGreaterThan(3);
    // Each ranked tool has its own review, in the same order.
    const source = read(`src/content/guides/${guide.slug}.tsx`);
    const reviewed = [...source.matchAll(/<ToolReview\s+id="(\w+)"/g)].map((m) => m[1]);
    expect(reviewed).toEqual(guide.ranking);
  });

  it("links every guide to the main one, and the main one to every guide", () => {
    const main = read("src/content/guides/best-url-shorteners.tsx");
    for (const { slug } of GUIDES.filter((g) => g.slug !== "best-url-shorteners")) {
      expect(main).toContain(`to="${slug}"`);
      expect(read(`src/content/guides/${slug}.tsx`)).toContain('to="best-url-shorteners"');
    }
  });

  it("lists every guide in the sitemap and llms.txt (run: node scripts/seo-files.mjs --write)", () => {
    const sitemap = read("public/sitemap.xml");
    const llms = read("public/llms.txt");
    for (const guide of GUIDES) {
      expect(sitemap).toContain(`<loc>${guideUrl(guide.slug)}</loc>`);
      expect(llms).toContain(guide.description);
    }
  });
});
