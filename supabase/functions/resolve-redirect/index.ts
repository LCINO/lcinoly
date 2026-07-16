// Supabase Edge Function: resolve-redirect
//
// Server-side redirect target resolver for links with per-visitor rules
// (link_redirect_rules). Called synchronously by the redirect route ONLY when
// the link has has_redirect_rules = true — ordinary links skip this entirely
// and keep today's fast client-only path.
//
// The function:
//   1) Parses the visitor's UA header → { os, browser } (fail open → null)
//   2) Resolves country from the client IP via ipwho.is (fail open → null)
//   3) Calls resolve_link_redirect_rule(link_id, country, os, browser) which
//      returns the most-specific matching rule's URL, tie-broken by earliest
//      created_at.
//
// Returns { url: string | null, country, os, browser }. `url` = null means
// no rule matched → caller falls through to the link's default original_url.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { getClientIp, parseVisitorUA, resolveGeo } from "../_shared/visitor-context.ts";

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
    const linkId: string | undefined = body?.link_id;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!linkId || typeof linkId !== "string" || !uuidRe.test(linkId)) {
      return new Response(
        JSON.stringify({ url: null, reason: "invalid_link_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userAgent = req.headers.get("user-agent") || "";
    const { os, browser } = parseVisitorUA(userAgent);
    const { ip } = getClientIp(req);
    const { country } = await resolveGeo(ip || "");

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      console.error("[resolve-redirect] Missing SUPABASE env vars");
      return new Response(
        JSON.stringify({ url: null, country, os, browser, reason: "server_misconfigured" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await admin.rpc("resolve_link_redirect_rule", {
      _link_id: linkId,
      _country: country,
      _os: os,
      _browser: browser,
    });

    if (error) {
      console.error("[resolve-redirect] RPC error:", error);
      return new Response(
        JSON.stringify({ url: null, country, os, browser, reason: "rpc_error" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const url = typeof data === "string" && data.length > 0 ? data : null;
    return new Response(
      JSON.stringify({ url, country, os, browser }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[resolve-redirect] Unexpected error:", err);
    return new Response(
      JSON.stringify({ url: null, reason: "exception" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
