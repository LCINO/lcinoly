// generate-bio-avatar
// Attempts AI image generation via Lovable AI Gateway (google/gemini-2.5-flash-image)
// and uploads the resulting PNG to the private "bio-backgrounds" bucket under the
// caller's folder, returning a long-lived signed URL. Falls back to a deterministic
// inline SVG (initials + hue from username) when AI generation is unavailable/fails.
//
// Returns: { avatar_url: string, generated_via: "ai_image" | "fallback_svg" }.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callAIImage } from "../_shared/ai-provider.ts";

const FEATURE_KEY = "bio_avatar_generation";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AI_TIMEOUT_MS = 25000;
const BUCKET = "bio-backgrounds";

function hueFromString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 360;
}

function initialsFrom(name: string, fallback: string): string {
  const src = (name || fallback || "?").trim();
  if (!src) return "?";
  const parts = src.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return src.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function svgAvatarDataUrl(displayName: string, username: string): string {
  const seed = (username || displayName || "bio").toLowerCase();
  const hue = hueFromString(seed);
  const hue2 = (hue + 40) % 360;
  const initials = initialsFrom(displayName, username);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(${hue},70%,55%)"/><stop offset="100%" stop-color="hsl(${hue2},65%,40%)"/></linearGradient></defs><rect width="512" height="512" rx="96" fill="url(#g)"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-weight="700" font-size="220" fill="#ffffff" fill-opacity="0.95">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function tryAiImage(prompt: string): Promise<Uint8Array | null> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) return null;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!resp.ok) {
      console.error("[generate-bio-avatar] AI non-OK:", resp.status, await resp.text().catch(() => ""));
      return null;
    }
    const json = await resp.json();
    // Gateway may normalize to OpenAI images shape or return chat-completions with image_url.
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
    console.error("[generate-bio-avatar] AI response had no image payload");
    return null;
  } catch (err) {
    console.error("[generate-bio-avatar] AI call failed:", err);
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
    const displayName = typeof body?.display_name === "string" ? body.display_name.trim().slice(0, 120) : "";
    const username = typeof body?.username === "string" ? body.username.trim().slice(0, 60) : "";
    const about = typeof body?.about === "string" ? body.about.trim().slice(0, 500) : "";

    const subject = displayName || username || "creator";
    const nicheHint = about ? ` representing: ${about}` : "";
    const prompt =
      `A clean, modern abstract avatar icon for "${subject}"${nicheHint}. ` +
      `Flat vector design, geometric, single tasteful accent color on a soft complementary background. ` +
      `Square 1:1 composition, centered, minimal, no text, no letters, no words, no watermark, no logo type.`;

    const imgBytes = await tryAiImage(prompt);

    if (imgBytes && imgBytes.length > 200) {
      try {
        const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false } });
        const path = `${userId}/generated/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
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
        return new Response(
          JSON.stringify({ avatar_url: signed.signedUrl, generated_via: "ai_image" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      } catch (err) {
        console.error("[generate-bio-avatar] upload failed, falling back:", err);
      }
    }

    const svgUrl = svgAvatarDataUrl(displayName, username);
    return new Response(
      JSON.stringify({ avatar_url: svgUrl, generated_via: "fallback_svg" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[generate-bio-avatar] Unexpected error:", err);
    return new Response(JSON.stringify({ error: "generation_failed" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
