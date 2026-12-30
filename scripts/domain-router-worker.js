/**
 * Lcinoly domain router: short links on domains that already have a website.
 *
 * Attach it as a Cloudflare route (e.g. `vidmah.com/*`) in front of the site.
 * For each request it decides:
 *
 *   domain.com/            → the website
 *   domain.com/a/b, /x.png → the website
 *   domain.com/<slug>      → the short link or bio page, if one exists
 *                            for this domain; otherwise the website
 *
 * So the only rule is: do not create a link with the same name as a page of
 * the website. One Worker serves every domain; it tells them apart by hostname.
 *
 * Simple links redirect from the edge. Links that need a screen of their own
 * (password, cloaking, redirect rules, pixels, scheduling, backups) and bio
 * pages are sent to the Lcinoly app with `?via=<domain>`.
 *
 * Any lookup failure or slowness falls through to the website.
 *
 * Setup
 * -----
 * 1. Cloudflare → Workers & Pages → Create Worker, name it `lcinoly-router`,
 *    paste this file, Deploy.
 * 2. Worker → Settings → Domains & Routes → Add → Route, for each domain:
 *    `domain.com/*` (and `www.domain.com/*` if the site uses www).
 *    Set the route to "fail open" so the website stays up if the Worker's
 *    daily limit is ever reached.
 * 3. The domain's DNS record must be proxied (orange cloud).
 * 4. In Lcinoly → Domains, add the domain and follow the steps to verify it.
 */

const SUPABASE_URL = "https://gdxmvhehwjpogcopdiwn.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkeG12aGVod2pwb2djb3BkaXduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3OTMwMzEsImV4cCI6MjA5OTM2OTAzMX0.JOhYCBtdQD9wacuN3FPBnzUnbDy3P94ASGyBOvLEE4s";

const APP_ORIGIN = "https://lcinoly.lcino.com";

// The domain whose links carry no custom domain (Lcinoly's "default domain").
const DEFAULT_DOMAIN = "lcino.com";

const LOOKUP_TIMEOUT_MS = 2000;

const BOT_RE =
  /facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|skypeuripreview/i;

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

const domainIds = new Map(); // hostname → { id, at }

async function rpc(name, args) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${name} failed: ${res.status}`);
  return res.json();
}

/** null = default domain; undefined = not a Lcinoly domain, leave it alone. */
async function domainIdFor(host) {
  if (host === DEFAULT_DOMAIN) return null;
  const cached = domainIds.get(host);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.id;
  const value = await rpc("get_domain_id_by_hostname", { _host: host });
  const id = typeof value === "string" ? value : undefined;
  if (domainIds.size > 100) domainIds.clear();
  domainIds.set(host, { id, at: Date.now() });
  return id;
}

/** The single path segment to look up, or null if this is clearly a site URL. */
function slugOf(pathname) {
  const match = /^\/([^/]+)\/?$/.exec(pathname);
  if (!match) return null;
  let slug;
  try {
    slug = decodeURIComponent(match[1]).normalize("NFC");
  } catch {
    return null;
  }
  // A dot means a file (robots.txt, favicon.ico); "_" prefixes are build assets.
  if (slug.startsWith("_") || /[\s./\\?#]/.test(slug) || [...slug].length > 32) return null;
  return slug;
}

function needsApp(row) {
  return Boolean(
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
    row.cta_banner_enabled,
  );
}

function withUtm(target, row) {
  if (!UTM_KEYS.some((k) => row[k]?.trim())) return target;
  try {
    const url = new URL(target);
    for (const k of UTM_KEYS) if (row[k]?.trim()) url.searchParams.set(k, row[k].trim());
    return url.toString();
  } catch {
    return target;
  }
}

function toApp(slug, url, host) {
  const target = new URL(`/${encodeURIComponent(slug)}`, APP_ORIGIN);
  target.search = url.search;
  if (host !== DEFAULT_DOMAIN) target.searchParams.set("via", host);
  return Response.redirect(target.toString(), 302);
}

/**
 * Tells Lcinoly about a click. The visitor's place comes from Cloudflare here:
 * the receiving server would only see this Worker's address, not the visitor's.
 */
async function logClick(request, slug, domainId) {
  const { headers, cf } = request;
  const body = {
    short_code: slug,
    domain_id: domainId || undefined,
    referrer: headers.get("referer") || undefined,
    user_agent: headers.get("user-agent") || undefined,
    language: headers.get("accept-language") || undefined,
    country: cf?.country || headers.get("cf-ipcountry") || undefined,
    city: cf?.city || undefined,
  };
  const ip = headers.get("cf-connecting-ip");
  if (ip) {
    // Same salted hash the app stores, so unique visitors are counted once.
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`lcinoly-ip:${ip}`),
    );
    body.ip_hash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  const res = await fetch(`${APP_ORIGIN}/api/click`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error("[lcinoly-router] click not logged:", res.status);
}

/** A response for a short link or bio page, or null to show the website. */
async function resolve(request, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  // Lets Lcinoly confirm that this domain is connected.
  if (url.pathname === "/_lcinoly-check") return Response.json({ lcinoly: "router" });
  const slug = slugOf(url.pathname);
  if (!slug) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const domainId = await domainIdFor(host);
  if (domainId === undefined) return null;

  const scope = domainId ? { p_domain_id: domainId } : {};
  const rows = await rpc("get_link_for_redirect", { p_short_code: slug, ...scope });
  const row = Array.isArray(rows) ? rows[0] : null;

  if (row) {
    if (BOT_RE.test(request.headers.get("user-agent") || "")) {
      const og = await rpc("get_link_og", {
        _short_code: slug,
        ...(domainId ? { _domain_id: domainId } : {}),
      });
      const card = Array.isArray(og) ? og[0] : null;
      if (
        card &&
        (card.og_title || card.og_description || card.og_image_url || card.og_platform_overrides)
      ) {
        return toApp(slug, url, host);
      }
    }
    // The app logs these clicks itself; logging here too would count them twice.
    if (needsApp(row)) return toApp(slug, url, host);
    if (request.method === "GET") {
      ctx.waitUntil(logClick(request, slug, domainId).catch(() => {}));
    }
    return new Response(null, {
      status: row.redirect_type === "301" ? 301 : 302,
      headers: { location: withUtm(row.original_url, row) },
    });
  }

  const bio = await rpc("get_bio_page", {
    _username: slug,
    _use_subdomain: false,
    ...(domainId ? { _domain_id: domainId } : {}),
  });
  return Array.isArray(bio) && bio.length > 0 ? toApp(slug, url, host) : null;
}

export default {
  async fetch(request, env, ctx) {
    ctx.passThroughOnException?.();
    let response = null;
    try {
      response = await resolve(request, ctx);
    } catch (error) {
      console.error("[lcinoly-router]", error);
    }
    return response ?? fetch(request);
  },
};
