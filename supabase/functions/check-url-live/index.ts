// Supabase Edge Function: check-url-live
// Given a URL, checks whether it's reachable (2xx/3xx) using HEAD then GET.
// Returns { live: true } or { live: false, reason?: string }. Fails safe as
// not live on any error, timeout, or non-2xx/3xx response.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TIMEOUT_MS = 5000;

function isValidHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function tryRequest(url: string, method: "HEAD" | "GET"): Promise<Response | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        // Use a real desktop browser UA: many origins reject obviously-custom
        // bot identifiers with 403/406 even though they serve real visitors fine.
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
        Accept: "*/*",
      },
    });
    return resp;
  } catch (_err) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json().catch(() => ({ url: undefined }));

    if (!url || typeof url !== "string" || !isValidHttpUrl(url)) {
      return new Response(
        JSON.stringify({ live: false, reason: "invalid_input" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Try HEAD first.
    let resp = await tryRequest(url, "HEAD");

    // Fall back to GET if HEAD failed, or the server rejected HEAD.
    if (!resp || resp.status === 405 || resp.status === 501 || resp.status === 400) {
      resp = await tryRequest(url, "GET");
    }

    if (!resp) {
      return new Response(
        JSON.stringify({ live: false, reason: "network_error_or_timeout" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 401/403 mean the origin actively responded and is reachable — the destination
    // exists and is under the link creator's control (e.g., intentionally
    // password-protected content). That's different from a genuinely dead URL
    // (DNS failure, connection refused, timeout, 5xx, or a real 404/410 confirming
    // the page is gone). Keep 404/410/5xx and network-level failures as "dead".
    const live =
      (resp.status >= 200 && resp.status < 400) ||
      resp.status === 401 ||
      resp.status === 403;
    return new Response(
      JSON.stringify({ live, status: resp.status }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("[check-url-live] Unexpected error:", err);
    return new Response(
      JSON.stringify({ live: false, reason: "exception" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
