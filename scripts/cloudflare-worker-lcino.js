/**
 * Lcinoly — Apex Domain Routing Worker for lcino.com
 * =====================================================
 *
 * Runs on the Cloudflare route `lcino.com/*` and decides at the edge, per
 * request, whether a URL belongs to the Lcino brand site or to Lcinoly:
 *
 *   lcino.com/            → brand site (origin passthrough)
 *   lcino.com/assets.js   → any file/asset path → origin passthrough
 *   lcino.com/about       → known brand route → origin passthrough
 *   lcino.com/wise        → short code → resolved via Supabase → instant
 *                           301/302 redirect at the Cloudflare edge
 *   lcino.com/<unknown>   → no short link matched → origin passthrough, so
 *                           lcino.com serves its own clean 404 page
 *
 * Short links that need the full Lcinoly flow (password gate, cloaking,
 * per-visitor redirect rules, pixel/conversion tracking, scheduled or
 * backup URLs, CTA banners) are bounced to the Lcinoly app origin so the
 * interstitial experience works exactly as it does there. The app's client
 * flow logs those clicks itself — the worker must NOT log them too, or the
 * visit would be double-counted in the analytics.
 *
 * Setup
 * -----
 * 1. Cloudflare Dashboard → Workers & Pages → Create Worker (for lcino.com).
 * 2. Paste this file and click Deploy.
 * 3. Worker → Settings → Domains & Routes → Add Route: `lcino.com/*`,
 *    attached to this Worker.
 *
 * Notes
 * -----
 * - The resolver RPC (`get_link_for_redirect`) is the same public,
 *   security-definer function the Lcinoly app itself uses for redirects.
 *   It only returns active, non-expired links and hides password-protected
 *   destinations — nothing sensitive is exposed.
 * - Clicks are logged to `log-click-advanced` for every edge redirect, with
 *   the visitor IP (hashed to a stable ip_hash), User-Agent, language and
 *   referrer forwarded so geo, device and unique-visitor analytics stay
 *   complete — identical to what the app's own redirect flow records.
 * - Resolver failures never break brand traffic: any error falls back to
 *   the origin.
 */

const SUPABASE_URL = "https://gdxmvhehwjpogcopdiwn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkeG12aGVod2pwb2djb3BkaXduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3OTMwMzEsImV4cCI6MjA5OTM2OTAzMX0.JOhYCBtdQD9wacuN3FPBnzUnbDy3P94ASGyBOvLEE4s";

// Lcinoly app origin — where interstitial flows (password gate, cloaking,
// etc.) live. Change this if you later serve Lcinoly from its own domain.
const APP_ORIGIN = "https://lcinoly.lovable.app";

// Paths that are always served by the brand site, never treated as slugs.
const RESERVED_PATHS = new Set([
  "",
  "index.html",
  "robots.txt",
  "sitemap.xml",
  "favicon.ico",
  "favicon.png",
  "apple-touch-icon.png",
  "404",
  "404.html",
  "500",
  "500.html",
]);

// Path prefixes reserved for infrastructure (e.g. /_next, /_app).
const RESERVED_PREFIXES = ["/_"];

// A short code is a single path segment: /wise — not /wise/sub.
const SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

// Hostname → custom_domains.id, cached for 5 minutes. Normally NULL for
// lcino.com (default-domain scope), but if lcino.com is ever registered as
// a verified custom domain the worker keeps resolving the right links.
let domainIdCache = { value: null, at: 0 };
async function getDomainId() {
  if (Date.now() - domainIdCache.at < 5 * 60 * 1000) return domainIdCache.value;
  let value = null;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_domain_id_by_hostname`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({ _host: "lcino.com" }),
    });
    if (res.ok) {
      const val = await res.json();
      if (typeof val === "string") value = val;
    }
  } catch {
    // fall back to default-domain scope
  }
  domainIdCache = { value, at: Date.now() };
  return value;
}

// Stable per-visitor hash of the client IP (SHA-256, salted). Fills the
// ip_hash column so unique-visitor charts count edge redirects too —
// matching the format the app's own redirect flow stores.
async function hashIp(ip) {
  if (!ip) return null;
  try {
    const bytes = new TextEncoder().encode(`lcinoly-ip:${ip}`);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return null;
  }
}

async function resolveShortCode(slug, domainId) {
  const args = { p_short_code: slug };
  if (domainId) args.p_domain_id = domainId;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_link_for_redirect`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

/**
 * True when the link must be handled by the Lcinoly app's full client flow
 * (password gate, cloaking, per-visitor rules, pixels, conversions,
 * scheduling, backups, CTA banners) instead of a plain edge redirect.
 * Mirrors the app's own fast-path checks.
 */
function needsAppInterstitial(row) {
  return (
    !row.original_url ||
    row.has_password ||
    row.not_yet_active ||
    row.has_redirect_rules ||
    row.cloaking_enabled ||
    row.track_conversions ||
    row.fb_pixel_id ||
    row.google_ads_id ||
    row.ga_measurement_id ||
    row.backup_url_1 ||
    row.backup_url_2 ||
    row.cta_banner_enabled
  );
}

function logClick(ctx, slug, request, domainId) {
  try {
    const headers = {
      "Content-Type": "application/json",
      "user-agent": request.headers.get("user-agent") || "",
    };
    const ip =
      request.headers.get("cf-connecting-ip") ||
      (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
      null;
    if (ip) headers["x-forwarded-for"] = ip;
    const lang = request.headers.get("accept-language");
    if (lang) headers["accept-language"] = lang;
    const body = {
      short_code: slug,
      referrer: request.headers.get("referer") || undefined,
      domain_id: domainId || undefined,
    };
    ctx.waitUntil(
      (async () => {
        const ipHash = await hashIp(ip);
        if (ipHash) body.ip_hash = ipHash;
        await fetch(`${SUPABASE_URL}/functions/v1/log-click-advanced`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }).catch(() => {});
      })(),
    );
  } catch {
    // never block the redirect on logging
  }
}

export default {
  async fetch(request, env, ctx) {
    // Only route plain page loads; anything else goes straight to origin.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return fetch(request);
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // Root, reserved infrastructure paths, any file/asset path (last
    // segment contains a dot) and multi-segment brand routes are served
    // normally by lcino.com.
    const segments = path.split("/").filter(Boolean);
    if (
      segments.length === 0 ||
      segments.length > 1 ||
      RESERVED_PATHS.has(segments[0] ?? "") ||
      RESERVED_PREFIXES.some((p) => path.startsWith(p)) ||
      (segments[0] ?? "").includes(".")
    ) {
      return fetch(request);
    }

    const slug = segments[0];
    if (!SLUG_RE.test(slug)) {
      return fetch(request);
    }

    try {
      const domainId = await getDomainId();
      const row = await resolveShortCode(slug, domainId);
      if (row) {
        if (needsAppInterstitial(row)) {
          // Full Lcinoly flow (password gate, interstitials, tracking).
          // Do NOT log here — the app's client flow logs this visit; a
          // worker log would double-count the click.
          return Response.redirect(`${APP_ORIGIN}/${slug}`, 302);
        }
        // Clean fast-path link → instant edge redirect. Log the click here
        // with full visitor context (ip_hash, UA, language, referrer).
        logClick(ctx, slug, request, domainId);
        const status = row.redirect_type === "301" ? 301 : 302;
        return Response.redirect(row.original_url, status);
      }
      // No short link matched → brand site handles it (its own 404).
    } catch {
      // Resolver failure → never break brand traffic.
    }
    return fetch(request);
  },
};
