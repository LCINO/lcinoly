// suggest-link-metadata
// Given an original_url, best-effort fetches the destination page's <title>
// and <meta name="description">, then asks the Lovable AI Gateway for
// 2-4 short tags and a URL-safe custom alias suggestion.
// Fails open: returns { error: "suggestion_failed" } on any failure instead
// of throwing, so the client can render an inline message without blocking
// link creation.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FETCH_TIMEOUT_MS = 3500;
const AI_TIMEOUT_MS = 15000;

function fail(reason = "suggestion_failed", status = 200) {
  return new Response(JSON.stringify({ error: reason }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isValidHttpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

async function fetchPageMeta(url: string): Promise<{ title?: string; description?: string }> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; LcinolySuggest/1.0; +https://lcinoly.lovable.app)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!resp.ok) return {};
    const ct = resp.headers.get("content-type") ?? "";
    if (!ct.toLowerCase().includes("html")) return {};
    // Cap body size to ~200 KB for safety.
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
    const html = new TextDecoder("utf-8", { fatal: false }).decode(
      concat(chunks),
    );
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
  } catch {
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

function sanitizeTag(t: unknown): string | null {
  if (typeof t !== "string") return null;
  const cleaned = t
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
  return cleaned.length >= 2 ? cleaned : null;
}

function sanitizeAlias(a: unknown): string | null {
  if (typeof a !== "string") return null;
  const cleaned = a
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return cleaned.length >= 3 ? cleaned : null;
}

async function callAiGateway(prompt: string): Promise<{ tags: string[]; alias: string } | null> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) return null;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You suggest concise, useful metadata for a shortened link. Reply with ONLY valid minified JSON matching {\"tags\":[\"...\"],\"alias\":\"...\"}. Tags: 2-4 items, lowercase, single word or short hyphenated phrase, no punctuation. Alias: short (3-30 chars), lowercase, hyphenated, URL-safe, meaningful (e.g. 'topcashback-review' not random). No markdown, no code fences.",
          },
          { role: "user", content: prompt },
        ],
        temperature: 0.4,
      }),
    });
    if (!resp.ok) {
      console.error("[suggest-link-metadata] AI gateway non-OK:", resp.status);
      return null;
    }
    const json = await resp.json();
    const raw: string | undefined = json?.choices?.[0]?.message?.content;
    if (!raw) return null;
    const jsonText = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const parsed = JSON.parse(jsonText);
    const tags = Array.isArray(parsed?.tags)
      ? Array.from(new Set(parsed.tags.map(sanitizeTag).filter(Boolean))).slice(0, 4)
      : [];
    const alias = sanitizeAlias(parsed?.alias) ?? "";
    if (!alias || tags.length === 0) return null;
    return { tags: tags as string[], alias };
  } catch (err) {
    console.error("[suggest-link-metadata] AI call failed:", err);
    return null;
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { original_url } = await req.json().catch(() => ({ original_url: undefined }));
    const parsed = typeof original_url === "string" ? isValidHttpUrl(original_url) : null;
    if (!parsed) return fail("invalid_url");

    const meta = await fetchPageMeta(parsed.toString());

    const prompt = [
      `URL: ${parsed.toString()}`,
      `Host: ${parsed.hostname}`,
      `Path: ${parsed.pathname}`,
      meta.title ? `Page title: ${meta.title}` : null,
      meta.description ? `Page description: ${meta.description}` : null,
      "",
      "Return JSON with 2-4 tags and one alias.",
    ].filter(Boolean).join("\n");

    const result = await callAiGateway(prompt);
    if (!result) return fail();

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[suggest-link-metadata] Unexpected error:", err);
    return fail();
  }
});
