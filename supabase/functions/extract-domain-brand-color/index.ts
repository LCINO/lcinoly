// Extract a dominant brand color from a domain's favicon and cache the
// result in public.domain_brand_colors. Fails open — returns { ok: false }
// with a reason when it can't produce a meaningful color; callers should
// silently fall back to their default hover behavior.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { decode as decodePng } from "https://deno.land/x/pngs@0.1.1/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CACHE_MAX_AGE_DAYS = 30;

function normalizeDomain(input: string): string | null {
  try {
    const raw = (input ?? "").trim();
    if (!raw) return null;
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function toHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
}

/** Extract dominant non-neutral color from RGBA pixel buffer. */
function extractDominantColor(rgba: Uint8Array): string | null {
  // Bucket by 4-bit-per-channel for a small histogram, then weight by saturation.
  const buckets = new Map<number, { r: number; g: number; b: number; w: number }>();
  const step = 4;
  for (let i = 0; i < rgba.length; i += 4 * step) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    if (a < 128) continue;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Skip near-white, near-black, and unsaturated grays.
    if (lum < 0.08 || lum > 0.96) continue;
    if (sat < 0.2) continue;

    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const w = sat * (1 - Math.abs(0.5 - lum) * 0.6);
    const cur = buckets.get(key);
    if (cur) {
      cur.r += r * w;
      cur.g += g * w;
      cur.b += b * w;
      cur.w += w;
    } else {
      buckets.set(key, { r: r * w, g: g * w, b: b * w, w });
    }
  }
  if (buckets.size === 0) return null;
  let best: { r: number; g: number; b: number; w: number } | null = null;
  for (const v of buckets.values()) {
    if (!best || v.w > best.w) best = v;
  }
  if (!best || best.w <= 0) return null;
  return `#${toHex(best.r / best.w)}${toHex(best.g / best.w)}${toHex(best.b / best.w)}`;
}

async function fetchFaviconRgba(domain: string): Promise<Uint8Array | null> {
  // Google's favicon service reliably returns a PNG for most public domains.
  const url = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ctype = res.headers.get("content-type") ?? "";
    const buf = new Uint8Array(await res.arrayBuffer());
    if (!ctype.includes("png")) return null;
    const decoded = decodePng(buf);
    // pngs library returns { image: Uint8Array, width, height } RGBA8.
    if (!decoded?.image || decoded.image.length < 4) return null;
    // Reject Google's generic globe fallback — it is a small, ~16×16 grey image.
    if (decoded.width <= 20) return null;
    return decoded.image as Uint8Array;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { domain: rawDomain } = await req.json();
    const domain = normalizeDomain(rawDomain);
    if (!domain) {
      return new Response(JSON.stringify({ ok: false, reason: "invalid_domain" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // Check cache first.
    const { data: existing } = await supabase
      .from("domain_brand_colors")
      .select("color_hex, extracted_at")
      .eq("domain", domain)
      .maybeSingle();

    if (existing?.color_hex) {
      const age = (Date.now() - new Date(existing.extracted_at).getTime()) / (1000 * 60 * 60 * 24);
      if (age < CACHE_MAX_AGE_DAYS) {
        return new Response(JSON.stringify({ ok: true, domain, color: existing.color_hex, cached: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const rgba = await fetchFaviconRgba(domain);
    if (!rgba) {
      return new Response(JSON.stringify({ ok: false, reason: "favicon_unavailable" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const color = extractDominantColor(rgba);
    if (!color) {
      return new Response(JSON.stringify({ ok: false, reason: "no_dominant_color" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase
      .from("domain_brand_colors")
      .upsert({ domain, color_hex: color, extracted_at: new Date().toISOString() });

    return new Response(JSON.stringify({ ok: true, domain, color, cached: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, reason: "error", message: String(e) }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
