// suggest-bio-description
// Generates a concise 160-char-max bio description for a Bio Page based on a
// free-text "about you" input plus optional context (display name, username,
// existing block content). Fails open with { error: "suggestion_failed" }.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TIMEOUT_MS = 15000;
const BIO_MAX = 160;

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

    if (!about && !displayName && headings.length === 0 && paragraphs.length === 0) {
      return fail("insufficient_context");
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return fail();

    const promptLines: string[] = [];
    if (displayName) promptLines.push(`Display name: ${displayName}`);
    if (username) promptLines.push(`Username: ${username}`);
    if (about) promptLines.push(`About (free-text from user): ${about}`);
    if (headings.length > 0) promptLines.push(`Existing headings on page: ${JSON.stringify(headings)}`);
    if (paragraphs.length > 0) promptLines.push(`Existing paragraphs on page: ${JSON.stringify(paragraphs)}`);
    if (socialPlatforms.length > 0) promptLines.push(`Linked social platforms: ${JSON.stringify(socialPlatforms)}`);
    promptLines.push(
      `Write a single natural-sounding bio line, STRICTLY under ${BIO_MAX} characters, no hashtags, no emojis, no quotation marks around the whole thing. Return JSON: {"suggestion":"..."}.`,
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
                `You write concise bio-page taglines. Reply with ONLY valid minified JSON {"suggestion":"..."}. The suggestion MUST be under ${BIO_MAX} characters, one line, natural and warm, no marketing fluff, no hashtags, no emojis, no wrapping quotes. No markdown, no code fences.`,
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
      let suggestion = typeof parsed?.suggestion === "string" ? parsed.suggestion : "";
      suggestion = suggestion.replace(/\s+/g, " ").trim();
      // Strip wrapping quotes if the model added them despite instructions.
      if (
        (suggestion.startsWith('"') && suggestion.endsWith('"')) ||
        (suggestion.startsWith("'") && suggestion.endsWith("'"))
      ) {
        suggestion = suggestion.slice(1, -1).trim();
      }
      if (suggestion.length > BIO_MAX) suggestion = suggestion.slice(0, BIO_MAX).trimEnd();
      if (!suggestion) return fail();
      return new Response(
        JSON.stringify({ suggestion }),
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
