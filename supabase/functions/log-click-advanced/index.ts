// Supabase Edge Function: log-click-advanced
// Server-side click logger. Parses User-Agent + resolves geo from client IP,
// then calls the log_click RPC (SECURITY DEFINER) using the service role key.
//
// UA parsing, geo lookup, and Accept-Language parsing are FAIL OPEN — any
// error / timeout / private IP results in NULL fields. Click logging must
// never be blocked by an upstream issue.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  getClientIp,
  parseAcceptLanguage,
  parseVisitorUA,
  resolveGeo,
} from "../_shared/visitor-context.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

    const userAgent = req.headers.get("user-agent") || "";
    const { deviceType, browser, os } = parseVisitorUA(userAgent);

    const { ip } = getClientIp(req);
    const { country, city } = await resolveGeo(ip || "");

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
    return new Response(
      JSON.stringify({ ok: false, reason: "exception" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
