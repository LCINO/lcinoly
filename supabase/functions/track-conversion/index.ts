// Public conversion-tracking pixel.
//
// Loaded as a 1x1 <img> from the end user's success/thank-you page. Reads
// the `lc_cid` query parameter (a UUID minted at redirect time), looks up
// the matching clicks row and inserts a conversion_events record.
//
// SILENT FAIL: this endpoint always returns a 200 + transparent 1x1 GIF,
// regardless of whether the click id is valid, so a broken destination page
// never breaks or leaks whether the id exists. No CORS restrictions —
// callable from any domain. No auth required (verify_jwt = false).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// 43-byte transparent 1x1 GIF.
const GIF_BYTES = Uint8Array.from([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00,
  0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0x21, 0xf9, 0x04, 0x01, 0x00,
  0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00,
  0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b,
]);

const pixelHeaders = {
  "Content-Type": "image/gif",
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "Access-Control-Allow-Origin": "*",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pixelResponse() {
  return new Response(GIF_BYTES, { status: 200, headers: pixelHeaders });
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const cid = url.searchParams.get("lc_cid");
    if (!cid || !UUID_RE.test(cid)) {
      return pixelResponse();
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      // Silent fail — still serve the pixel.
      return pixelResponse();
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Look up the click that owns this cid. If not found, no-op.
    const { data: clickRow, error: clickErr } = await admin
      .from("clicks")
      .select("link_id")
      .eq("client_click_id", cid)
      .limit(1)
      .maybeSingle();

    if (clickErr || !clickRow?.link_id) {
      return pixelResponse();
    }

    await admin.from("conversion_events").insert({
      link_id: clickRow.link_id,
      client_click_id: cid,
    });
  } catch (err) {
    console.error("[track-conversion] error:", err);
  }
  return pixelResponse();
});
