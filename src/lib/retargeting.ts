// Retargeting pixel helpers for the redirect page.
// Fires Facebook Pixel + Google Ads global site tag + GA4 before redirecting.

const FB_PIXEL_RE = /^[0-9]{6,20}$/;
const GOOGLE_ADS_RE = /^AW-[0-9A-Za-z_/-]{4,32}$/;
const GA4_RE = /^G-[A-Z0-9]{4,20}$/i;

export function validateFbPixelId(v: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = v.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (!FB_PIXEL_RE.test(trimmed)) {
    return { ok: false, error: "Facebook Pixel ID must be 6–20 digits (e.g. 123456789012345)." };
  }
  return { ok: true, value: trimmed };
}

export function validateGoogleAdsId(v: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = v.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (!GOOGLE_ADS_RE.test(trimmed)) {
    return { ok: false, error: "Google Ads ID must look like AW-123456789." };
  }
  return { ok: true, value: trimmed };
}

export function validateGaMeasurementId(v: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = v.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (!GA4_RE.test(trimmed)) {
    return { ok: false, error: "GA4 Measurement ID must look like G-XXXXXXXXXX." };
  }
  return { ok: true, value: trimmed.toUpperCase() };
}

function injectScript(src: string, id: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") return resolve();
    if (document.getElementById(id)) return resolve();
    const s = document.createElement("script");
    s.id = id;
    s.async = true;
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });
}

// Fires Facebook Pixel init + PageView. Safe no-op if id is null.
export async function fireFacebookPixel(pixelId: string | null | undefined): Promise<void> {
  if (!pixelId || typeof window === "undefined") return;
  try {
    // Minimal fbevents.js loader (Meta's official inline snippet, condensed).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (!w.fbq) {
      const n: any = function (...args: unknown[]) {
        n.callMethod ? n.callMethod.apply(n, args) : n.queue.push(args);
      };
      if (!w._fbq) w._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = "2.0";
      n.queue = [];
      w.fbq = n;
      await injectScript("https://connect.facebook.net/en_US/fbevents.js", "lc-fb-pixel");
    }
    w.fbq("init", pixelId);
    w.fbq("track", "PageView");
  } catch (err) {
    console.warn("[retargeting] fb pixel failed", err);
  }
}

// Fires Google Ads / gtag conversion tag. Safe no-op if id is null.
export async function fireGoogleAdsTag(adsId: string | null | undefined): Promise<void> {
  if (!adsId || typeof window === "undefined") return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (!w.dataLayer) w.dataLayer = [];
    // eslint-disable-next-line prefer-rest-params
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag("js", new Date());
    await injectScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(adsId)}`,
      "lc-gtag",
    );
    w.gtag("config", adsId);
  } catch (err) {
    console.warn("[retargeting] google ads tag failed", err);
  }
}

// Fires all configured pixels in parallel with a short bounded wait so the
// redirect can proceed even if a network is slow. Returns after `maxWaitMs`.
// Fires GA4 via gtag.js. Safe no-op if id is null.
export async function fireGA4(measurementId: string | null | undefined): Promise<void> {
  if (!measurementId || typeof window === "undefined") return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (!w.dataLayer) w.dataLayer = [];
    // eslint-disable-next-line prefer-rest-params
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments); };
    w.gtag("js", new Date());
    await injectScript(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`,
      "lc-ga4",
    );
    w.gtag("config", measurementId, { send_page_view: true });
  } catch (err) {
    console.warn("[retargeting] GA4 failed", err);
  }
}

// Fires all configured pixels in parallel with a short bounded wait so the
// redirect can proceed even if a network is slow. Returns after `maxWaitMs`.
export async function firePixels(
  fbPixelId: string | null | undefined,
  googleAdsId: string | null | undefined,
  gaMeasurementId: string | null | undefined,
  maxWaitMs = 700,
): Promise<void> {
  if (!fbPixelId && !googleAdsId && !gaMeasurementId) return;
  const all = Promise.allSettled([
    fireFacebookPixel(fbPixelId),
    fireGoogleAdsTag(googleAdsId),
    fireGA4(gaMeasurementId),
  ]);
  await Promise.race([
    all,
    new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}
