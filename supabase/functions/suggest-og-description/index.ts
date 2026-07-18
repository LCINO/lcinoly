// suggest-og-description
// Generates a compelling 1-2 sentence social-media OG description for a link.
// Reuses the shared page-content fetcher (YouTube oEmbed + generic HTML meta)
// so behavior stays consistent with suggest-link-metadata. Fails open with
// { error: "suggestion_failed" }.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { fetchPageMeta, isValidHttpUrl } from "../_shared/page-content.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TIMEOUT_MS = 15000;
const OG_MAX = 280;

function sanitizeHashtag(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const cleaned = v
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 30);
  return cleaned.length >= 2 ? cleaned : null;
}

function fail(reason = "suggestion_failed") {
  return new Response(JSON.stringify({ error: reason }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const original_url = body?.original_url;
    const parsed = typeof original_url === "string" ? isValidHttpUrl(original_url) : null;
    if (!parsed) return fail("invalid_url");

    const meta = await fetchPageMeta(parsed);
    const contentAvailable = Boolean(meta.title || meta.description);

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return fail();

    const promptLines: string[] = [
      `URL: ${parsed.toString()}`,
      `Host: ${parsed.hostname}`,
      `Path: ${parsed.pathname}`,
    ];
    if (meta.title) promptLines.push(`Page title: ${meta.title}`);
    if (meta.description) promptLines.push(`Page description: ${meta.description}`);
    if (!contentAvailable) {
      promptLines.push(
        "NOTE: The destination page's real content could NOT be retrieved. Write a HONEST, generic social description based only on the URL structure. Do not fabricate specific claims about the page's content.",
      );
    }
    promptLines.push(
      `Write a compelling social-media-style description, 1-2 sentences, under ${OG_MAX} characters, suitable for an OG description meta tag. No hashtags, no emojis. Return JSON: {"suggestion":"..."}.`,
    );

    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
    try {
      const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content:
                `You write concise social-preview descriptions for shared links. Reply with ONLY valid minified JSON {"suggestion":"..."}. Keep it under ${OG_MAX} characters, 1-2 sentences, engaging but honest. No hashtags, no emojis, no wrapping quotes, no markdown, no code fences.`,
            },
            { role: "user", content: promptLines.join("\n") },
          ],
          temperature: 0.5,
        }),
      });
      if (!resp.ok) {
        console.error("[suggest-og-description] AI non-OK:", resp.status);
        return fail();
      }
      const json = await resp.json();
      const raw: string | undefined = json?.choices?.[0]?.message?.content;
      if (!raw) return fail();
      const jsonText = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
      const parsed2 = JSON.parse(jsonText);
      let suggestion = typeof parsed2?.suggestion === "string" ? parsed2.suggestion : "";
      suggestion = suggestion.replace(/\s+/g, " ").trim();
      if (
        (suggestion.startsWith('"') && suggestion.endsWith('"')) ||
        (suggestion.startsWith("'") && suggestion.endsWith("'"))
      ) {
        suggestion = suggestion.slice(1, -1).trim();
      }
      if (suggestion.length > OG_MAX) suggestion = suggestion.slice(0, OG_MAX).trimEnd();
      if (!suggestion) return fail();
      return new Response(
        JSON.stringify({ suggestion, contentAvailable }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } catch (err) {
      console.error("[suggest-og-description] AI call failed:", err);
      return fail();
    } finally {
      clearTimeout(t);
    }
  } catch (err) {
    console.error("[suggest-og-description] Unexpected error:", err);
    return fail();
  }
});
