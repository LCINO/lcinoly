// Shared helpers for redirect / logging edge functions:
//   - client IP extraction from forwarding headers
//   - private/loopback IP detection
//   - IP → country/city (via ipwho.is), FAIL OPEN
//   - User-Agent parsing → device / browser / os, FAIL OPEN
//   - Accept-Language primary tag parsing, FAIL OPEN
//
// All helpers must NEVER throw. Redirect and click logging paths are
// user-facing hot paths — any error/timeout falls back to nulls so the
// visitor is never blocked by an upstream lookup.

// deno-lint-ignore no-explicit-any
import UAParser from "https://esm.sh/ua-parser-js@1.0.38";

export const GEO_TIMEOUT_MS = 2500;

export function getClientIp(req: Request): { ip: string | null; header: string | null } {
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

export function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === "::1" || ip === "127.0.0.1" || ip.startsWith("::ffff:127.")) return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

export function normalizeDeviceType(t: string | undefined): string {
  if (!t) return "Desktop";
  const lower = t.toLowerCase();
  if (lower === "mobile") return "Mobile";
  if (lower === "tablet") return "Tablet";
  if (lower === "smarttv" || lower === "console" || lower === "wearable" || lower === "embedded") {
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  return "Desktop";
}

export function parseAcceptLanguage(header: string | null | undefined): string | null {
  if (!header || typeof header !== "string") return null;
  try {
    const first = header.split(",")[0]?.trim();
    if (!first) return null;
    const tag = first.split(";")[0]?.trim();
    if (!tag) return null;
    const primary = tag.split(/[-_]/)[0]?.trim().toLowerCase();
    if (!primary) return null;
    if (!/^[a-z]{2,3}$/.test(primary)) return null;
    return primary;
  } catch (_err) {
    return null;
  }
}

export type UAInfo = {
  deviceType: string | null;
  browser: string | null;
  os: string | null;
};

export function parseVisitorUA(userAgent: string | null | undefined): UAInfo {
  const ua = userAgent ?? "";
  try {
    // deno-lint-ignore no-explicit-any
    const parser = new (UAParser as any)(ua);
    const r = parser.getResult();
    return {
      deviceType: normalizeDeviceType(r?.device?.type),
      browser: r?.browser?.name || null,
      os: r?.os?.name || null,
    };
  } catch (_err) {
    return { deviceType: null, browser: null, os: null };
  }
}

export async function resolveGeo(ip: string): Promise<{ country: string | null; city: string | null }> {
  if (!ip || isPrivateOrLocalIp(ip)) {
    return { country: null, city: null };
  }
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), GEO_TIMEOUT_MS);
  try {
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) return { country: null, city: null };
    // deno-lint-ignore no-explicit-any
    const json: any = await resp.json().catch(() => null);
    if (!json || json.success !== true) return { country: null, city: null };
    const country = typeof json.country === "string" && json.country ? json.country : null;
    const city = typeof json.city === "string" && json.city ? json.city : null;
    return { country, city };
  } catch (_err) {
    return { country: null, city: null };
  } finally {
    clearTimeout(t);
  }
}
