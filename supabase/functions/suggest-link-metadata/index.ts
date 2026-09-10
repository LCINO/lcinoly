// suggest-link-metadata
// Given an original_url (+ optional list of the user's existing folder names),
// best-effort fetches the destination page's <title> and <meta name="description">
// (YouTube URLs use the oEmbed endpoint to bypass bot-blocking), then asks the
// Lovable AI Gateway for tags, an alias, a title, and a best-matching folder.
// Fails open: returns { error: "suggestion_failed" } on any failure instead of
// throwing, so the client can render an inline message without blocking link
// creation.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { fetchPageMeta, isValidHttpUrl } from "../_shared/page-content.ts";
import { callAI, parseJsonLoose } from "../_shared/ai-provider.ts";

const FEATURE_KEY = "link_metadata_suggestion";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TIMEOUT_MS = 15000;

function fail(reason = "suggestion_failed", status = 200) {
  return new Response(JSON.stringify({ error: reason }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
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

function sanitizeTitle(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(/\s+/g, " ").trim().slice(0, 80);
}

type AiResult = {
  tags: string[];
  alias: string;
  title: string;
  suggested_folder: string | null;
};

async function callAiGateway(prompt: string): Promise<AiResult | null> {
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
              "You suggest concise, useful metadata for a shortened link. Reply with ONLY valid minified JSON matching {\"tags\":[\"...\"],\"alias\":\"...\",\"title\":\"...\",\"suggested_folder\":\"...\"|null}. " +
              "Tags: 2-4 items, lowercase, single word or short hyphenated phrase, no punctuation. " +
              "Alias: 3-30 chars, lowercase, hyphenated, URL-safe, meaningful (e.g. 'topcashback-review' not random). " +
              "Title: concise human-readable, under 60 chars, no marketing suffixes (drop trailing '| Brand', ' - Site name', etc). " +
              "suggested_folder: EXACT name of the best-matching folder from the user's provided list, or null if none clearly fit. Never invent a folder name not in the list. " +
              "If the user notes that the destination page content was NOT retrieved, base your suggestions strictly on URL structure (host, path) and prefer generic literal terms over specific fabricated claims. " +
              "No markdown, no code fences.",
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
    const title = sanitizeTitle(parsed?.title);
    const suggested_folder =
      typeof parsed?.suggested_folder === "string" && parsed.suggested_folder.trim().length > 0
        ? parsed.suggested_folder.trim().slice(0, 80)
        : null;
    if (!alias || tags.length === 0) return null;
    return { tags: tags as string[], alias, title, suggested_folder };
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
    const body = await req.json().catch(() => ({}));
    const original_url = body?.original_url;
    const folderNamesRaw = Array.isArray(body?.folder_names) ? body.folder_names : [];
    const folderNames: string[] = folderNamesRaw
      .filter((v: unknown) => typeof v === "string" && v.trim().length > 0)
      .map((v: string) => v.trim().slice(0, 80))
      .slice(0, 50);

    const parsed = typeof original_url === "string" ? isValidHttpUrl(original_url) : null;
    if (!parsed) return fail("invalid_url");

    const meta = await fetchPageMeta(parsed);
    const contentAvailable = Boolean(meta.title || meta.description);

    const promptLines: string[] = [
      `URL: ${parsed.toString()}`,
      `Host: ${parsed.hostname}`,
      `Path: ${parsed.pathname}`,
    ];
    if (meta.title) promptLines.push(`Page title: ${meta.title}`);
    if (meta.description) promptLines.push(`Page description: ${meta.description}`);
    if (!contentAvailable) {
      promptLines.push(
        "NOTE: The destination page's real content could NOT be retrieved. Base your suggestions strictly on the URL structure above. Prefer generic/literal tags over fabricated specific-sounding ones. Do not invent details about the page.",
      );
    }
    if (folderNames.length > 0) {
      promptLines.push(`User's existing folders (choose exact match or null): ${JSON.stringify(folderNames)}`);
    } else {
      promptLines.push("User has no folders — suggested_folder must be null.");
    }
    promptLines.push("Return JSON with tags, alias, title, suggested_folder.");

    const result = await callAiGateway(promptLines.join("\n"));
    if (!result) return fail();

    let folder = result.suggested_folder;
    if (folder && !folderNames.some((n) => n.toLowerCase() === folder!.toLowerCase())) {
      folder = null;
    } else if (folder) {
      folder = folderNames.find((n) => n.toLowerCase() === folder!.toLowerCase()) ?? folder;
    }

    return new Response(
      JSON.stringify({
        tags: result.tags,
        alias: result.alias,
        title: result.title,
        suggested_folder: folder,
        contentAvailable,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[suggest-link-metadata] Unexpected error:", err);
    return fail();
  }
});
