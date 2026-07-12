// Supabase Edge Function: check-url-safety
// Calls Google Safe Browsing API v4 threatMatches:find to check URL reputation.
// Fails open (safe: true, checkSkipped: true) on any upstream failure so
// legitimate link creation is not blocked by a transient service issue.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const THREAT_TYPES = ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json().catch(() => ({ url: undefined }));

    if (!url || typeof url !== "string") {
      return new Response(
        JSON.stringify({ safe: true, checkSkipped: true, reason: "invalid_input" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const apiKey = Deno.env.get("GOOGLE_SAFE_BROWSING_API_KEY");
    if (!apiKey) {
      console.warn("[check-url-safety] GOOGLE_SAFE_BROWSING_API_KEY not set — skipping check");
      return new Response(
        JSON.stringify({ safe: true, checkSkipped: true, reason: "missing_api_key" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = {
      client: { clientId: "lcinoly-shortener", clientVersion: "1.0.0" },
      threatInfo: {
        threatTypes: THREAT_TYPES,
        platformTypes: ["ANY_PLATFORM"],
        threatEntryTypes: ["URL"],
        threatEntries: [{ url }],
      },
    };

    const resp = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    if (!resp.ok) {
      console.error("[check-url-safety] Google API non-OK:", resp.status, await resp.text().catch(() => ""));
      return new Response(
        JSON.stringify({ safe: true, checkSkipped: true, reason: "upstream_error" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const json = await resp.json();
    const match = json?.matches?.[0];
    if (match) {
      return new Response(
        JSON.stringify({ safe: false, threatType: match.threatType ?? "UNKNOWN" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ safe: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[check-url-safety] Unexpected error:", err);
    return new Response(
      JSON.stringify({ safe: true, checkSkipped: true, reason: "exception" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
