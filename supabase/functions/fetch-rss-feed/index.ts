// Supabase Edge Function: fetch-rss-feed
// Fetches an RSS or Atom feed URL and returns the latest 10 items as JSON.
// Fails gracefully by returning { items: [], error } on any parse/fetch failure.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Item = {
  title: string;
  link: string;
  pubDate: string;
  description: string;
};

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function stripCdata(s: string): string {
  return s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/g, "$1").trim();
}

function stripTags(s: string): string {
  return decodeHtmlEntities(s.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function truncate(s: string, n: number): string {
  const t = s.trim();
  return t.length <= n ? t : t.slice(0, n - 1).trimEnd() + "…";
}

/** Pull the first tag content (case-insensitive) from an XML fragment. */
function tag(fragment: string, name: string): string | null {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i");
  const m = fragment.match(re);
  return m ? stripCdata(m[1]) : null;
}

/** Pull an attribute value from an <atom:link href="..."/> style tag. */
function attr(fragment: string, name: string, attribute: string): string | null {
  const re = new RegExp(`<${name}[^>]*\\b${attribute}=(?:"([^"]*)"|'([^']*)')`, "i");
  const m = fragment.match(re);
  return m ? (m[1] ?? m[2] ?? null) : null;
}

function parseFeed(xml: string): Item[] {
  const isRss = /<item[\s>]/i.test(xml);
  const chunkRe = isRss
    ? /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi
    : /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi;

  const items: Item[] = [];
  let m: RegExpExecArray | null;
  while ((m = chunkRe.exec(xml)) !== null && items.length < 10) {
    const chunk = m[1];
    const title = stripTags(tag(chunk, "title") ?? "");
    let link = tag(chunk, "link") ?? "";
    if (!link || /<link\b/i.test(chunk) === false) {
      // Atom uses <link href="..." /> self-closing
    }
    if (!/^https?:\/\//i.test(link)) {
      const hrefLink = attr(chunk, "link", "href");
      if (hrefLink) link = hrefLink;
    }
    link = link.trim();
    const pubDate =
      tag(chunk, "pubDate") ??
      tag(chunk, "published") ??
      tag(chunk, "updated") ??
      "";
    const descRaw =
      tag(chunk, "description") ??
      tag(chunk, "summary") ??
      tag(chunk, "content") ??
      tag(chunk, "content:encoded") ??
      "";
    const description = truncate(stripTags(descRaw), 150);
    if (title || link) {
      items.push({ title, link, pubDate: pubDate.trim(), description });
    }
  }
  return items;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const { feed_url } = await req.json().catch(() => ({ feed_url: undefined }));
    if (!feed_url || typeof feed_url !== "string" || !/^https?:\/\//i.test(feed_url)) {
      return new Response(
        JSON.stringify({ items: [], error: "invalid_url" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(feed_url, {
      headers: { "User-Agent": "Lcinoly-RSS/1.0", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" },
      signal: controller.signal,
    }).catch((e) => {
      console.warn("[fetch-rss-feed] fetch failed", e);
      return null;
    });
    clearTimeout(timeout);
    if (!res || !res.ok) {
      return new Response(
        JSON.stringify({ items: [], error: "fetch_failed" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const xml = await res.text();
    const items = parseFeed(xml);
    return new Response(
      JSON.stringify({ items, error: null }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("[fetch-rss-feed] error", e);
    return new Response(
      JSON.stringify({ items: [], error: "server_error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
