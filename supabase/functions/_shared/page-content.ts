// Shared destination-page metadata fetcher used by AI-suggestion edge
// functions. Handles YouTube via oEmbed (bypasses bot-blocking) and other
// URLs via a plain HTML GET with a real browser UA. Fails open: any error
// yields {} so callers can degrade to URL-only prompting.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

export const FETCH_TIMEOUT_MS = 3500;

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

export function isValidHttpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

export function isYouTubeUrl(u: URL): boolean {
  const h = u.hostname.toLowerCase().replace(/^www\./, "");
  if (h === "youtu.be") return true;
  if (h === "youtube.com" || h === "m.youtube.com" || h === "music.youtube.com") {
    return u.pathname === "/watch" || u.pathname.startsWith("/shorts/");
  }
  return false;
}

async function fetchYouTubeOEmbed(url: string): Promise<{ title?: string; description?: string }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const resp = await fetch(endpoint, { signal: controller.signal });
    if (!resp.ok) {
      console.error("[page-content] YouTube oEmbed non-OK:", resp.status);
      return {};
    }
    const json = await resp.json();
    const title = typeof json?.title === "string" ? json.title.trim().slice(0, 300) : undefined;
    const author = typeof json?.author_name === "string" ? json.author_name.trim() : undefined;
    return {
      title,
      description: author ? `YouTube video by ${author}` : undefined,
    };
  } catch (err) {
    console.error("[page-content] YouTube oEmbed failed:", err);
    return {};
  } finally {
    clearTimeout(t);
  }
}

function concat(chunks: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const c of chunks) len += c.byteLength;
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out;
}

async function fetchHtmlMeta(url: string): Promise<{ title?: string; description?: string }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!resp.ok) {
      console.error("[page-content] fetchHtmlMeta non-OK:", resp.status, "for", url);
      return {};
    }
    const ct = resp.headers.get("content-type") ?? "";
    if (!ct.toLowerCase().includes("html")) {
      console.error("[page-content] fetchHtmlMeta non-HTML:", ct);
      return {};
    }
    const reader = resp.body?.getReader();
    if (!reader) return {};
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < 200_000) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    try { await reader.cancel(); } catch { /* ignore */ }
    const html = new TextDecoder("utf-8", { fatal: false }).decode(concat(chunks));
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i
      .exec(html)?.[1]
      ?.replace(/\s+/g, " ")
      .trim()
      .slice(0, 300);
    const description = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["']/i
      .exec(html)?.[1]
      ?.replace(/\s+/g, " ")
      .trim()
      .slice(0, 500);
    return { title, description };
  } catch (err) {
    console.error("[page-content] fetchHtmlMeta error:", err);
    return {};
  } finally {
    clearTimeout(t);
  }
}

export async function fetchPageMeta(u: URL): Promise<{ title?: string; description?: string }> {
  return isYouTubeUrl(u) ? fetchYouTubeOEmbed(u.toString()) : fetchHtmlMeta(u.toString());
}
