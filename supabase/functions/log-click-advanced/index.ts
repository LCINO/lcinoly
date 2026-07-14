// Supabase Edge Function: log-click-advanced
// Server-side click logger. Parses User-Agent + resolves geo from client IP,
// then calls the log_click RPC (SECURITY DEFINER) using the service role key.
//
// Design notes:
// - We NEVER trust client-supplied device/browser/location values. UA is
//   parsed here from the request header, and geo is resolved from the IP we
//   observe on this request.
// - No raw IP is ever persisted. The caller supplies the same ip_hash it
//   already computes today; the raw IP is used only in-memory to hit the
//   geolocation provider.
// - Geo lookup FAILS OPEN: on any error, timeout, private IP, or missing
//   IP we simply record NULL country/city and continue. Click logging must
//   never be blocked by an upstream geo issue.
// - UA parsing FAILS OPEN in the same way: parse errors → NULL fields.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
// deno-lint-ignore no-explicit-any
import UAParser from "https://esm.sh/ua-parser-js@1.0.38";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GEO_TIMEOUT_MS = 2500;

function getClientIp(req: Request): { ip: string | null; header: string | null } {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return { ip: first, header: "x-forwarded-for" };
  }
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return { ip: cf, header: "cf-connecting-ip" };
  const xr = req.headers.get("x-real-ip");
  if (xr) return { ip: xr, header: "x-real-ip" };
  return { ip: null, header: null };
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === "::1" || ip === "127.0.0.1" || ip.startsWith("::ffff:127.")) return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  // 172.16.0.0 - 172.31.255.255
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  // Link-local / unique-local IPv6
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

function normalizeDeviceType(t: string | undefined): string {
  // ua-parser-js leaves device.type undefined for desktop.
  if (!t) return "Desktop";
  const lower = t.toLowerCase();
  if (lower === "mobile") return "Mobile";
  if (lower === "tablet") return "Tablet";
  if (lower === "smarttv" || lower === "console" || lower === "wearable" || lower === "embedded") {
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  return "Desktop";
}

/**
 * Extract the primary language subtag from an Accept-Language header
 * (e.g. "en" from "en-US,en;q=0.9", "bn" from "bn-BD,bn;q=0.9").
 *
 * FAIL OPEN: any missing/malformed input returns null so click logging
 * proceeds unaffected — this matches the geo/UA fail-open behavior.
 */
function parseAcceptLanguage(header: string | null | undefined): string | null {
  if (!header || typeof header !== "string") return null;
  try {
    // First comma-separated entry, drop q-value, split on "-"/"_" for primary tag.
    const first = header.split(",")[0]?.trim();
    if (!first) return null;
    const tag = first.split(";")[0]?.trim();
    if (!tag) return null;
    const primary = tag.split(/[-_]/)[0]?.trim().toLowerCase();
    if (!primary) return null;
    // ISO 639 primary language subtag: 2-3 ASCII letters.
    if (!/^[a-z]{2,3}$/.test(primary)) return null;
    return primary;
  } catch (_err) {
    return null;
  }
}

async function resolveGeo(ip: string): Promise<{ country: string | null; city: string | null }> {
  // FAIL OPEN: any error/timeout/private IP → { null, null }. Never throws.
  if (!ip || isPrivateOrLocalIp(ip)) {
    return { country: null, city: null };
  }
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), GEO_TIMEOUT_MS);
  try {
    // ipwho.is returns { success: boolean, country, city, ... } at top level.
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { country: null, city: null };
    }
    // deno-lint-ignore no-explicit-any
    const json: any = await resp.json().catch(() => null);
    if (!json || json.success !== true) {
      return { country: null, city: null };
    }
    const country = typeof json.country === "string" && json.country ? json.country : null;
    const city = typeof json.city === "string" && json.city ? json.city : null;
    return { country, city };
  } catch (_err) {
    return { country: null, city: null };
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const shortCode: string | undefined = body?.short_code;
    const referrer: string | undefined = body?.referrer;
    const ipHash: string | undefined = body?.ip_hash;
    const domainId: string | null =
      typeof body?.domain_id === "string" && body.domain_id.length > 0 ? body.domain_id : null;
    // Optional client-side UUID for per-click conversion correlation. Only
    // present when the source link has track_conversions = true. Validated
    // as a UUID string; anything else → null.
    const rawCid: unknown = body?.client_click_id;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const clientClickId: string | null =
      typeof rawCid === "string" && uuidRe.test(rawCid) ? rawCid : null;


    if (!shortCode || typeof shortCode !== "string") {
      return new Response(
        JSON.stringify({ ok: false, reason: "missing_short_code" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Server-side UA parse. FAIL OPEN on any parse issue → NULL fields.
    const userAgent = req.headers.get("user-agent") || "";
    let deviceType: string | null = null;
    let browser: string | null = null;
    let os: string | null = null;
    try {
      // deno-lint-ignore no-explicit-any
      const parser = new (UAParser as any)(userAgent);
      const r = parser.getResult();
      deviceType = normalizeDeviceType(r?.device?.type);
      browser = r?.browser?.name || null;
      os = r?.os?.name || null;
    } catch (_err) {
      // FAIL OPEN: UA parse errors must not block click logging.
    }

    // Server-side geo lookup from observed IP. FAIL OPEN inside resolveGeo.
    const { ip } = getClientIp(req);
    const { country, city } = await resolveGeo(ip || "");

    // Primary language subtag from Accept-Language. FAIL OPEN → null.
    const language = parseAcceptLanguage(req.headers.get("accept-language"));

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      console.error("[log-click-advanced] Missing SUPABASE env vars");
      return new Response(
        JSON.stringify({ ok: false, reason: "server_misconfigured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error } = await admin.rpc("log_click", {
      _short_code: shortCode,
      _user_agent: userAgent || null,
      _referrer: referrer || null,
      _ip_hash: ipHash || null,
      p_device_type: deviceType,
      p_browser: browser,
      p_os: os,
      p_country: country,
      p_city: city,
      p_domain_id: domainId,
      p_language: language,
      p_client_click_id: clientClickId,
    });


    if (error) {
      console.error("[log-click-advanced] log_click RPC error:", error);
      return new Response(
        JSON.stringify({ ok: false, reason: "rpc_error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[log-click-advanced] Unexpected error:", err);
    // FAIL OPEN at the outermost boundary too — respond 200 with ok:false so
    // the redirect flow (which fires this in the background) is never blocked.
    return new Response(
      JSON.stringify({ ok: false, reason: "exception" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
