// suggest-bio-description
// Generates a concise bio-page tagline plus a natural display-name suggestion
// based on a free-text "about you" input, username, and existing page content.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { callAI, parseJsonLoose } from "../_shared/ai-provider.ts";

const FEATURE_KEY = "bio_description_suggestion";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TIMEOUT_MS = 15000;
const BIO_MAX = 160;
const NAME_MAX = 60;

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
    const about = typeof body?.about === "string" ? body.about.trim().slice(0, 500) : "";
    const displayName = typeof body?.display_name === "string" ? body.display_name.trim().slice(0, 120) : "";
    const username = typeof body?.username === "string" ? body.username.trim().slice(0, 60) : "";
    const headings = Array.isArray(body?.headings)
      ? body.headings.filter((v: unknown) => typeof v === "string").slice(0, 5).map((v: string) => v.slice(0, 200))
      : [];
    const paragraphs = Array.isArray(body?.paragraphs)
      ? body.paragraphs.filter((v: unknown) => typeof v === "string").slice(0, 5).map((v: string) => v.slice(0, 400))
      : [];
    const socialPlatforms = Array.isArray(body?.social_platforms)
      ? body.social_platforms.filter((v: unknown) => typeof v === "string").slice(0, 10)
      : [];

    if (!about && !displayName && !username && headings.length === 0 && paragraphs.length === 0) {
      return fail("insufficient_context");
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return fail();

    const promptLines: string[] = [];
    if (displayName) promptLines.push(`Current display name: ${displayName}`);
    if (username) promptLines.push(`Username (handle): ${username}`);
    if (about) promptLines.push(`About (free-text from user): ${about}`);
    if (headings.length > 0) promptLines.push(`Existing headings on page: ${JSON.stringify(headings)}`);
    if (paragraphs.length > 0) promptLines.push(`Existing paragraphs on page: ${JSON.stringify(paragraphs)}`);
    if (socialPlatforms.length > 0) promptLines.push(`Linked social platforms: ${JSON.stringify(socialPlatforms)}`);
    promptLines.push(
      `Return JSON: {"suggestion":"<bio line>","display_name":"<name>"}. ` +
        `"suggestion" is a single natural bio line, STRICTLY under ${BIO_MAX} chars, no hashtags, no emojis, no wrapping quotes. ` +
        `"display_name" is a clean, human-readable display name (Title Case, spaces allowed) derived primarily from the username and about text — e.g. "vibecoding" + AI-tools niche → "VibeCoding AI Tools". Under ${NAME_MAX} chars, no emojis, no quotes, no handles with @.`,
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
                `You write concise bio-page taglines and clean display names. Reply with ONLY valid minified JSON {"suggestion":"...","display_name":"..."}. No markdown, no code fences.`,
            },
            { role: "user", content: promptLines.join("\n") },
          ],
          temperature: 0.6,
        }),
      });
      if (!resp.ok) {
        console.error("[suggest-bio-description] AI non-OK:", resp.status);
        return fail();
      }
      const json = await resp.json();
      const raw: string | undefined = json?.choices?.[0]?.message?.content;
      if (!raw) return fail();
      const jsonText = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
      const parsed = JSON.parse(jsonText);

      const clean = (s: unknown, max: number) => {
        let v = typeof s === "string" ? s : "";
        v = v.replace(/\s+/g, " ").trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1).trim();
        }
        if (v.length > max) v = v.slice(0, max).trimEnd();
        return v;
      };

      const suggestion = clean(parsed?.suggestion, BIO_MAX);
      const display_name = clean(parsed?.display_name, NAME_MAX);
      if (!suggestion && !display_name) return fail();
      return new Response(
        JSON.stringify({ suggestion, display_name }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } catch (err) {
      console.error("[suggest-bio-description] AI call failed:", err);
      return fail();
    } finally {
      clearTimeout(t);
    }
  } catch (err) {
    console.error("[suggest-bio-description] Unexpected error:", err);
    return fail();
  }
});
