// Click logging for redirects that happen on a server: the domain router
// Worker, the WordPress plugin, lcino.com and our own 301 links.
//
// These cannot use the `log-click-advanced` edge function. It reads the
// visitor's place from the caller's IP address, and when a server calls it,
// that is the server's address (Cloudflare replaces the visitor's, whatever
// x-forwarded-for says), so every click looked like the United States. Here the
// caller states the visitor's details. Browsers still log through the edge
// function, which sees their real address.
import { UAParser } from "ua-parser-js";
import { agentEnv, json } from "./agent/env";

export type ServerClick = {
  shortCode: string;
  domainId?: string | null;
  referrer?: string | null;
  userAgent?: string | null;
  /** Raw Accept-Language header. */
  language?: string | null;
  /** Two-letter code. */
  country?: string | null;
  city?: string | null;
  /** Used for the place when country or city is missing, and for ipHash. Never stored. */
  ip?: string | null;
  ipHash?: string | null;
};

// Link previews, search engines and scripts are not visitors. "Cubot" is a phone brand.
const BOT =
  /(?<!cu)bot\b|crawler|spider|facebookexternalhit|facebookcatalog|facebot|meta-external|whatsapp\/|skypeuripreview|google-inspectiontool|googleother|mediapartners|headlesschrome|lighthouse|^(curl|wget|python|go-http-client|node|axios|java)\b/i;

export function isAutomated(userAgent: string | null | undefined): boolean {
  return !userAgent?.trim() || BOT.test(userAgent);
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

// Where the dashboard's country list uses another name. It comes from
// i18n-iso-countries, whose server build does not run on Workers.
const DASHBOARD_NAMES: Record<string, string> = {
  BL: "Saint Barthélemy",
  BN: "Brunei Darussalam",
  BQ: "Bonaire, Sint Eustatius and Saba",
  CD: "Democratic Republic of the Congo",
  CG: "Republic of the Congo",
  CI: "Cote d'Ivoire",
  FK: "Falkland Islands (Malvinas)",
  FM: "Micronesia, Federated States of",
  HK: "Hong Kong",
  HM: "Heard Island and McDonald Islands",
  LA: "Lao People's Democratic Republic",
  MD: "Moldova, Republic of",
  MF: "Saint Martin (French part)",
  MM: "Myanmar",
  MO: "Macao",
  PS: "State of Palestine",
  RE: "Reunion",
  ST: "Sao Tome and Principe",
  SX: "Sint Maarten (Dutch part)",
  SY: "Syrian Arab Republic",
  UM: "United States Minor Outlying Islands",
  VA: "Holy See (Vatican City State)",
  VC: "Saint Vincent and the Grenadines",
  GS: "South Georgia and the South Sandwich Islands",
  VG: "Virgin Islands, British",
  VI: "Virgin Islands, U.S.",
};

/** "BD" → "Bangladesh", in the spelling the dashboard can match to a flag. */
export function countryName(code: string | null | undefined): string | null {
  const iso = code?.trim().toUpperCase() ?? "";
  // XX (unknown) and T1 (Tor) are not countries.
  if (!/^[A-Z]{2}$/.test(iso) || iso === "XX") return null;
  if (DASHBOARD_NAMES[iso]) return DASHBOARD_NAMES[iso];
  const name = regionNames.of(iso);
  if (!name || name === iso) return null;
  return name.replace(" & ", " and ").replace(/^St\. /, "Saint ");
}

function languageOf(header: string | null | undefined): string | null {
  const primary = header?.split(",")[0].split(/[;_-]/)[0].trim().toLowerCase();
  return primary && /^[a-z]{2,3}$/.test(primary) ? primary : null;
}

function deviceOf(type: string | undefined): string {
  if (!type) return "Desktop";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

async function lookUpPlace(ip: string): Promise<{ country: string | null; city: string | null }> {
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(2500),
    });
    const place = (await res.json()) as {
      success?: boolean;
      country_code?: string;
      city?: string;
    };
    if (!place.success) return { country: null, city: null };
    return { country: countryName(place.country_code), city: place.city || null };
  } catch {
    return { country: null, city: null };
  }
}

/** Same salted hash everywhere, so a visitor counts once on every path. */
async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`lcinoly-ip:${ip}`),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Records one click. Returns false when it was automated traffic. */
export async function recordServerClick(click: ServerClick): Promise<boolean> {
  if (isAutomated(click.userAgent)) return false;
  let country = countryName(click.country);
  let city = click.city?.trim() || null;
  if (click.ip && (!country || !city)) {
    const place = await lookUpPlace(click.ip);
    // Never pair one source's city with another source's country.
    if (!country || country === place.country) {
      country = place.country;
      city = city ?? place.city;
    }
  }
  const agent = new UAParser(click.userAgent ?? "").getResult();
  const { supabaseUrl, supabaseKey } = agentEnv();
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/log_click`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: supabaseKey },
    body: JSON.stringify({
      _short_code: click.shortCode,
      _user_agent: click.userAgent,
      _referrer: click.referrer || null,
      _ip_hash: click.ipHash || (click.ip ? await hashIp(click.ip) : null),
      p_device_type: deviceOf(agent.device.type),
      p_browser: agent.browser.name ?? null,
      p_os: agent.os.name ?? null,
      p_country: country,
      p_city: city,
      p_domain_id: click.domainId || null,
      p_language: languageOf(click.language),
      p_client_click_id: null,
    }),
  });
  if (!res.ok) throw new Error(`log_click failed: ${res.status}`);
  return true;
}

/** The visitor behind a request that reached this app directly. */
export function visitorOf(request: Request) {
  const cf = (request as Request & { cf?: { country?: string; city?: string } }).cf;
  const { headers } = request;
  return {
    referrer: headers.get("referer"),
    userAgent: headers.get("user-agent"),
    language: headers.get("accept-language"),
    country: cf?.country ?? headers.get("cf-ipcountry"),
    city: cf?.city,
    ip: headers.get("cf-connecting-ip"),
  };
}

/** POST /api/click, called by the router Worker, the WordPress plugin and lcino.com. */
export async function handleClickRequest(request: Request): Promise<Response | null> {
  if (new URL(request.url).pathname !== "/api/click") return null;
  if (request.method !== "POST") return json({ error: "Use POST." }, 405);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string, max: number) => {
    const value = body?.[key];
    return typeof value === "string" && value ? value.slice(0, max) : null;
  };
  const shortCode = text("short_code", 64);
  if (!shortCode) return json({ error: "short_code is required." }, 400);
  try {
    const counted = await recordServerClick({
      shortCode,
      domainId: text("domain_id", 36),
      referrer: text("referrer", 2048),
      userAgent: text("user_agent", 1024),
      language: text("language", 256),
      country: text("country", 2),
      city: text("city", 128),
      ip: text("ip", 45),
      ipHash: text("ip_hash", 64),
    });
    return json({ ok: true, counted });
  } catch (error) {
    console.error("[click-log]", error);
    return json({ ok: false }, 502);
  }
}
