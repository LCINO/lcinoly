// generate-bio-theme
// AI-powered theme generator for a bio page. Returns a cohesive color/font
// theme plus (best-effort) an AI-generated background image uploaded to the
// private "bio-backgrounds" bucket. Falls back to null background_image_url
// if image generation is unavailable — a solid/gradient theme alone is a
// valid result. Fails open with { error } on total AI failure.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callAI, callAIImage, parseJsonLoose } from "../_shared/ai-provider.ts";

const FEATURE_KEY = "bio_theme_generation";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TEXT_TIMEOUT_MS = 15000;
const AI_IMAGE_TIMEOUT_MS = 25000;
const BUCKET = "bio-backgrounds";

const HEX_RE = /^#([0-9a-f]{6})$/i;

function normHex(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  let s = v.trim();
  if (!s.startsWith("#")) s = "#" + s;
  if (/^#([0-9a-f]{3})$/i.test(s)) {
    s = "#" + s.slice(1).split("").map((c) => c + c).join("");
  }
  return HEX_RE.test(s) ? s.toLowerCase() : fallback;
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function tryAiTheme(
  key: string,
  description: string,
  ctx: { display_name: string; username: string; about: string },
  fontOptions: string[],
): Promise<
  | {
    background_color: string;
    text_color: string;
    gradient_overlay: boolean;
    gradient_end_color: string;
    font_family: string;
    image_prompt: string;
  }
  | null
> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), AI_TEXT_TIMEOUT_MS);
  try {
    const lines = [
      `User description of desired vibe: ${description}`,
    ];
    if (ctx.display_name) lines.push(`Display name: ${ctx.display_name}`);
    if (ctx.username) lines.push(`Username: ${ctx.username}`);
    if (ctx.about) lines.push(`About: ${ctx.about}`);
    lines.push(
      `Allowed font families (pick EXACTLY ONE, verbatim from this list): ${JSON.stringify(fontOptions)}.`,
    );
    lines.push(
      `Return ONLY minified JSON: {"background_color":"#rrggbb","text_color":"#rrggbb","gradient_overlay":true|false,"gradient_end_color":"#rrggbb","font_family":"<one of allowed>","image_prompt":"<short prompt describing an abstract background texture matching the vibe, suitable behind text>"}. ` +
        `Ensure text_color has strong contrast against background_color (WCAG AA-level readable). ` +
        `If gradient_overlay is true, gradient_end_color must harmonize with background_color; if false, still provide a plausible hex. ` +
        `image_prompt should describe a subtle, non-busy abstract background — no text, no logos, no faces.`,
    );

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
              "You design cohesive website color themes. Reply with ONLY valid minified JSON — no markdown, no code fences, no commentary.",
          },
          { role: "user", content: lines.join("\n") },
        ],
        temperature: 0.7,
      }),
    });
    if (!resp.ok) {
      console.error("[generate-bio-theme] AI text non-OK:", resp.status);
      return null;
    }
    const json = await resp.json();
    const raw: string | undefined = json?.choices?.[0]?.message?.content;
    if (!raw) return null;
    const jsonText = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
    const parsed = JSON.parse(jsonText);

    const background_color = normHex(parsed?.background_color, "#0F1123");
    const text_color = normHex(parsed?.text_color, "#F8FAFC");
    const gradient_overlay = parsed?.gradient_overlay === true;
    const gradient_end_color = normHex(parsed?.gradient_end_color, background_color);
    const rawFont = typeof parsed?.font_family === "string" ? parsed.font_family.trim() : "";
    const font_family = fontOptions.includes(rawFont) ? rawFont : fontOptions[0];
    const image_prompt = typeof parsed?.image_prompt === "string"
      ? parsed.image_prompt.trim().slice(0, 400)
      : "";
    return { background_color, text_color, gradient_overlay, gradient_end_color, font_family, image_prompt };
  } catch (err) {
    console.error("[generate-bio-theme] AI text call failed:", err);
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function tryAiBackgroundImage(key: string, prompt: string): Promise<Uint8Array | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), AI_IMAGE_TIMEOUT_MS);
  try {
    const fullPrompt =
      `Abstract background texture: ${prompt}. Subtle, low-contrast, minimal, ` +
      `not too busy, suitable as a website background behind readable text. ` +
      `Wide 16:9 composition, no text, no letters, no words, no watermark, no logos, no faces.`;
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: fullPrompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!resp.ok) {
      console.error("[generate-bio-theme] AI image non-OK:", resp.status);
      return null;
    }
    const json = await resp.json();
    const msg = json?.choices?.[0]?.message;
    const images: unknown[] = Array.isArray(msg?.images) ? msg.images : [];
    for (const img of images) {
      const url = (img as { image_url?: { url?: string } })?.image_url?.url;
      if (typeof url === "string" && url.startsWith("data:image")) {
        const b64 = url.split(",", 2)[1] || "";
        if (b64) return b64ToBytes(b64);
      }
    }
    const b64 = json?.data?.[0]?.b64_json;
    if (typeof b64 === "string" && b64.length > 0) return b64ToBytes(b64);
    return null;
  } catch (err) {
    console.error("[generate-bio-theme] AI image call failed:", err);
    return null;
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const description = typeof body?.description === "string"
      ? body.description.trim().slice(0, 500)
      : "";
    const display_name = typeof body?.display_name === "string"
      ? body.display_name.trim().slice(0, 120)
      : "";
    const username = typeof body?.username === "string"
      ? body.username.trim().slice(0, 60)
      : "";
    const about = typeof body?.about === "string"
      ? body.about.trim().slice(0, 500)
      : "";
    const rawFonts = Array.isArray(body?.font_options)
      ? body.font_options.filter((v: unknown) => typeof v === "string" && v.length > 0).slice(0, 40)
      : [];
    const font_options: string[] = rawFonts.length > 0
      ? rawFonts
      : ["Google Sans", "Inter", "Roboto", "Poppins", "Montserrat", "Playfair Display", "Georgia", "Arial", "Helvetica", "system-ui"];

    if (!description) {
      return new Response(JSON.stringify({ error: "missing_description" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "generation_failed" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const theme = await tryAiTheme(key, description, { display_name, username, about }, font_options);
    if (!theme) {
      return new Response(JSON.stringify({ error: "generation_failed" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let background_image_url: string | null = null;
    let imageVia: "ai_image" | "none" = "none";

    if (theme.image_prompt) {
      const imgBytes = await tryAiBackgroundImage(key, theme.image_prompt);
      if (imgBytes && imgBytes.length > 200) {
        try {
          const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false } });
          const path = `${userId}/generated/theme-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
          const { error: upErr } = await admin.storage.from(BUCKET).upload(path, imgBytes, {
            contentType: "image/png",
            upsert: false,
          });
          if (upErr) throw upErr;
          const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
          const { data: signed, error: signErr } = await admin.storage
            .from(BUCKET)
            .createSignedUrl(path, TEN_YEARS);
          if (signErr || !signed?.signedUrl) throw signErr || new Error("no signed url");
          background_image_url = signed.signedUrl;
          imageVia = "ai_image";
        } catch (err) {
          console.error("[generate-bio-theme] bg upload failed:", err);
        }
      }
    }

    return new Response(
      JSON.stringify({
        background_color: theme.background_color,
        text_color: theme.text_color,
        gradient_overlay: theme.gradient_overlay,
        gradient_end_color: theme.gradient_end_color,
        font_family: theme.font_family,
        background_image_url,
        generated_via: { image: imageVia },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[generate-bio-theme] Unexpected error:", err);
    return new Response(JSON.stringify({ error: "generation_failed" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
