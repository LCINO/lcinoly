import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AlertCircle, Clock, Link2, Loader2, Lock, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";
import { viaHost } from "@/lib/via-host";
import { firePixels } from "@/lib/retargeting";
import { formatRetryAfter } from "@/lib/format-duration";
import { buildFinalUrl, type UtmParams } from "@/lib/utm";
import {
  detectOgPlatform,
  hasAnyOg,
  isSocialCrawler,
  resolveOg,
  type OgPlatform,
} from "@/lib/og";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BioPageView, type BioViewData } from "@/components/BioPageView";
import type { BioBlock } from "@/lib/bio-blocks";
import { setBioHeaderHidden } from "@/lib/bio-chrome";
import { CloakedView, type CloakBanner } from "@/components/CloakedView";

type BotOgData = {
  bot: true;
  platform: OgPlatform | null;
  title: string | null;
  description: string | null;
  image: string | null;
  destination: string | null;
  shortCode: string;
};

// SSR-only: returns a real HTTP 301 Response when the link is an ordinary
// fast-path link explicitly marked as a permanent redirect.
//
// Deliberately conservative — anything that needs an interstitial or extra
// client work (password gate, cloaking, pixel tracking, custom redirect
// rules, scheduling, backup URLs, conversion tracking) returns null so the
// existing client-side flow handles it exactly as before. Links left on the
// default "302" also return null: their behavior is unchanged.
async function tryPermanentRedirect(
  supabaseUrl: string,
  headers: Record<string, string>,
  shortCode: string,
  domainId: string | null,
  getHeader: ((n: string) => string | undefined) | null,
): Promise<unknown | null> {
  try {
    const args: Record<string, unknown> = { p_short_code: shortCode };
    if (domainId) args.p_domain_id = domainId;
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/get_link_for_redirect`, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = (Array.isArray(rows) ? rows[0] : null) as Record<string, unknown> | null;
    if (!row) return null;
    if (row.redirect_type !== "301") return null;
    if (
      row.has_password ||
      row.not_yet_active ||
      row.cloaking_enabled ||
      row.has_redirect_rules ||
      row.track_conversions ||
      row.fb_pixel_id ||
      row.google_ads_id ||
      row.ga_measurement_id ||
      row.backup_url_1 ||
      row.backup_url_2
    ) {
      return null;
    }
    const target = typeof row.original_url === "string" ? row.original_url : null;
    if (!target) return null;

    // Log the click server-side so 301 links keep their analytics. Visitor
    // IP / UA / language are forwarded so geo + device breakdowns stay
    // accurate, and ip_hash is derived from the visitor IP so unique-visitor
    // counting works on this path too.
    //
    // Await (bounded) rather than fire-and-forget: on serverless runtimes an
    // unawaited fetch started before the redirect Response is returned can
    // be cancelled, silently dropping the click. The 1.5s cap keeps 301
    // redirects fast even if the logger is slow or unreachable.
    try {
      const logHeaders: Record<string, string> = { "Content-Type": "application/json" };
      const fwd = getHeader?.("x-forwarded-for") ?? getHeader?.("cf-connecting-ip");
      if (fwd) logHeaders["x-forwarded-for"] = fwd;
      const vua = getHeader?.("user-agent");
      if (vua) logHeaders["user-agent"] = vua;
      const lang = getHeader?.("accept-language");
      if (lang) logHeaders["accept-language"] = lang;

      let ipHash: string | undefined;
      const ipForHash = fwd?.split(",")[0]?.trim();
      if (ipForHash) {
        try {
          const digest = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(`lcinoly-ip:${ipForHash}`),
          );
          ipHash = Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");
        } catch {
          // hashing is best-effort — the click still gets logged
        }
      }

      await Promise.race([
        fetch(`${supabaseUrl}/functions/v1/log-click-advanced`, {
          method: "POST",
          headers: logHeaders,
          body: JSON.stringify({
            short_code: shortCode,
            referrer: getHeader?.("referer") ?? undefined,
            ip_hash: ipHash,
            domain_id: domainId,
          }),
        }),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]).catch(() => {});
    } catch {
      // never block the redirect on logging
    }

    const finalUrl = buildFinalUrl(target, row as UtmParams, null);
    return redirect({ href: finalUrl, statusCode: 301, throw: false }) as unknown as Response;
  } catch {
    return null;
  }
}



// Reserved static routes are matched before this dynamic route, so /login,
// /signup, /dashboard, /forgot-password, /reset-password still work.
//
// Root-level slug: first tried as a short link redirect; if none matches,
// tried as a bio-page username; if neither matches we show "not found".
//
// A tiny SSR-only loader inspects the request User-Agent. For known social
// crawlers with any og_* fields set, it fetches the resolved OG metadata so
// `head()` can emit correct <meta property="og:*"> tags and the component
// renders a static, crawler-friendly page instead of the client redirect.
// Real users pay one regex match against the User-Agent and nothing else —
// no Supabase call, no extra render work.
export const Route = createFileRoute("/$shortCode")({
  loader: async ({ params, location }): Promise<BotOgData | null> => {
    if (typeof document !== "undefined") return null;
    let ua = "";
    let host = "";
    let getHeader: ((n: string) => string | undefined) | null = null;
    try {
      // Dynamic + string-concat specifier so client import-protection
      // static analysis doesn't flag this SSR-only module.
      const spec = "@tanstack/react-start" + "/server";
      const srv = (await import(/* @vite-ignore */ spec)) as {
        getRequestHeader: (n: string) => string | undefined;
        getRequestHost: () => string;
      };
      getHeader = srv.getRequestHeader;
      ua = srv.getRequestHeader("user-agent") ?? "";
      host = viaHost(srv.getRequestHost(), location?.searchStr);
    } catch {
      return null;
    }
    const crawler = isSocialCrawler(ua);

    const supabaseUrl =
      (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined) ??
      import.meta.env.VITE_SUPABASE_URL;
    const anonKey =
      (typeof process !== "undefined" ? process.env.SUPABASE_PUBLISHABLE_KEY : undefined) ??
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !anonKey) return null;

    const headers = {
      apikey: anonKey,
      "Content-Type": "application/json",
    } as Record<string, string>;

    let domainId: string | null = null;
    const hostLc = host.toLowerCase();
    if (host && !hostLc.endsWith(".lovable.app") && !hostLc.startsWith("localhost")) {
      try {
        const dRes = await fetch(`${supabaseUrl}/rest/v1/rpc/get_domain_id_by_hostname`, {
          method: "POST",
          headers,
          body: JSON.stringify({ _host: host }),
        });
        if (dRes.ok) {
          const val = await dRes.json();
          if (typeof val === "string") domainId = val;
        }
      } catch {
        // swallow — fall back to default-domain scope
      }
    }

    // Real visitor (non-crawler): check whether this link is a plain
    // fast-path link marked as a PERMANENT redirect. Only then do we answer
    // with a true HTTP 301 from the server. Every other link (302, password,
    // cloaking, pixels, custom rules, scheduling, backups, conversion
    // tracking) keeps the existing client-side flow untouched.
    if (!crawler) {
      const permanent = await tryPermanentRedirect(
        supabaseUrl,
        headers,
        params.shortCode,
        domainId,
        getHeader,
      );
      if (permanent) throw permanent;
      return null;
    }


    try {
      const args: Record<string, unknown> = { _short_code: params.shortCode };
      if (domainId) args._domain_id = domainId;
      const res = await fetch(`${supabaseUrl}/rest/v1/rpc/get_link_og`, {
        method: "POST",
        headers,
        body: JSON.stringify(args),
      });
      if (!res.ok) return null;
      const rows = await res.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || !hasAnyOg(row)) return null;
      const platform = detectOgPlatform(ua);
      const resolved = resolveOg(row, platform);
      return {
        bot: true,
        platform,
        title: resolved.title,
        description: resolved.description,
        image: resolved.image,
        destination: row.has_password ? null : (row.destination as string | null) ?? null,
        shortCode: params.shortCode,
      };
    } catch {
      return null;
    }
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const meta: Array<{ title?: string; name?: string; property?: string; content?: string }> = [];
    const { title, description, image } = loaderData;
    if (title) {
      meta.push({ title });
      meta.push({ property: "og:title", content: title });
      meta.push({ name: "twitter:title", content: title });
    }
    if (description) {
      meta.push({ name: "description", content: description });
      meta.push({ property: "og:description", content: description });
      meta.push({ name: "twitter:description", content: description });
    }
    if (image) {
      meta.push({ property: "og:image", content: image });
      meta.push({ name: "twitter:image", content: image });
      meta.push({ name: "twitter:card", content: "summary_large_image" });
    } else {
      meta.push({ name: "twitter:card", content: "summary" });
    }
    return { meta };
  },
  component: RootSlug,
});

type RedirectStatus = "checking" | "redirect-loading" | "not-found" | "not-yet-active" | "rate-limited" | "password" | "bio" | "domain-not-connected" | "cloaked";

type CloakSetup = { banner: CloakBanner | null };

function getClientKey(): string | undefined {
  try {
    const KEY = "lcinoly_cid";
    let v = window.localStorage.getItem(KEY);
    if (!v) {
      v = crypto.randomUUID();
      window.localStorage.setItem(KEY, v);
    }
    return v;
  } catch {
    return undefined;
  }
}

async function hashKey(key: string): Promise<string> {
  const bytes = new TextEncoder().encode(key);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function checkUrlLive(url: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.functions.invoke("check-url-live", {
      body: { url },
    });
    if (error) return false;
    return !!(data && data.live === true);
  } catch {
    return false;
  }
}

async function resolveLiveUrl(candidates: Array<string | null | undefined>): Promise<string | null> {
  for (const c of candidates) {
    if (!c || typeof c !== "string") continue;
    const trimmed = c.trim();
    if (!trimmed) continue;
    // eslint-disable-next-line no-await-in-loop
    const live = await checkUrlLive(trimmed);
    if (live) return trimmed;
  }
  return null;
}

function logClick(
  shortCode: string,
  ipHash: string | undefined,
  domainId: string | null,
  clientClickId: string | null,
) {
  // Use navigator.sendBeacon(): purpose-built to deliver a small POST even
  // when the page is navigating away/unloading. fetch() (fire-and-forget or
  // otherwise) has no such guarantee — Safari in particular cancels it as
  // soon as navigation begins, which silently drops click logs.
  //
  // sendBeacon cannot set custom headers, so we hit the raw Edge Function
  // URL. log-click-advanced has verify_jwt = false (see supabase/config.toml)
  // so no Authorization/apikey header is required.
  try {
    const payload = {
      short_code: shortCode,
      referrer:
        typeof document !== "undefined" && document.referrer ? document.referrer : undefined,
      ip_hash: ipHash,
      domain_id: domainId,
      client_click_id: clientClickId ?? undefined,
    };
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    if (!supabaseUrl) return;
    const url = `${supabaseUrl}/functions/v1/log-click-advanced`;
    // IMPORTANT: use a CORS-safelisted Content-Type ("text/plain") so the
    // browser does NOT issue a preflight OPTIONS. sendBeacon can only queue
    // ONE simple request; if a preflight is required, the follow-up POST is
    // cancelled the moment window.location.replace() begins navigation —
    // that was the exact failure mode (edge logs showed OPTIONS 200s but
    // never a POST). The Edge Function parses the JSON body regardless of
    // Content-Type, so switching the label is safe.
    const blob = new Blob([JSON.stringify(payload)], { type: "text/plain" });

    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const queued = navigator.sendBeacon(url, blob);
      if (queued) return;
    }
    // Fallback for environments without sendBeacon: keepalive fetch. Also
    // omit Content-Type: application/json here so this path stays
    // preflight-free too.
    void fetch(url, {
      method: "POST",
      body: blob,
      keepalive: true,
    }).catch(() => {
      // Swallow — logging must never block or error the redirect.
    });

  } catch (err) {
    console.error("[shortCode] logClick sendBeacon threw:", err);
  }
}

async function resolveRuleTarget(linkId: string | null | undefined): Promise<string | null> {
  if (!linkId) return null;
  try {
    const { data, error } = await supabase.functions.invoke("resolve-redirect", {
      body: { link_id: linkId },
    });
    if (error) return null;
    const url = (data as { url?: string | null } | null)?.url;
    return typeof url === "string" && url.length > 0 ? url : null;
  } catch {
    return null;
  }
}



function extractCloakSetup(row: Record<string, unknown> | null | undefined): CloakSetup | null {
  if (!row) return null;
  if (!(row as { cloaking_enabled?: boolean }).cloaking_enabled) return null;
  const banner: CloakBanner | null = (row as { cta_banner_enabled?: boolean }).cta_banner_enabled
    ? {
        logo_url: (row as { cta_banner_logo_url?: string | null }).cta_banner_logo_url ?? null,
        text: (row as { cta_banner_text?: string | null }).cta_banner_text ?? null,
        redirect_url:
          (row as { cta_banner_redirect_url?: string | null }).cta_banner_redirect_url ?? null,
        bg_color: (row as { cta_banner_bg_color?: string | null }).cta_banner_bg_color ?? null,
        text_color: (row as { cta_banner_text_color?: string | null }).cta_banner_text_color ?? null,
        position:
          ((row as { cta_banner_position?: CloakBanner["position"] }).cta_banner_position ?? null),
      }
    : null;
  return { banner };
}

async function resolveAndRedirect(
  shortCode: string,
  candidates: Array<string | null | undefined>,
  ipHash: string | undefined,
  domainId: string | null,
  fbPixelId?: string | null,
  googleAdsId?: string | null,
  gaMeasurementId?: string | null,
  trackConversions?: boolean | null,
  utm?: UtmParams | null,
  cloak?: CloakSetup | null,
  onCloak?: (target: string, banner: CloakBanner | null) => void,
) {
  // Only run the liveness chain when there is somewhere to fall back TO.
  // With no backup URLs a "dead" verdict has no alternative destination, and a
  // checker false positive would silently bounce the visitor to our homepage —
  // so skip the check and go straight to the primary URL.
  const cleaned = candidates
    .map((c) => (typeof c === "string" ? c.trim() : ""))
    .filter((c) => c.length > 0);
  const target =
    cleaned.length > 1 ? await resolveLiveUrl(cleaned) : (cleaned[0] ?? null);
  // Mint a per-click UUID for conversion correlation ONLY when the link
  // opted in to conversion tracking. Otherwise behavior is unchanged.
  let clientClickId: string | null = null;
  if (trackConversions && target) {
    try {
      clientClickId = crypto.randomUUID();
    } catch {
      clientClickId = null;
    }
  }
  // Fire-and-forget — do NOT await. Click logging must never block redirect.
  logClick(shortCode, ipHash, domainId, clientClickId);
  // Pixel-aware path: only serve as an interstitial when at least one tracker
  // is configured. Otherwise fall straight through (fast redirect as today).
  const hasPixels = !!(fbPixelId || googleAdsId || gaMeasurementId);
  if (hasPixels) {
    await firePixels(fbPixelId, googleAdsId, gaMeasurementId);
  }
  if (target) {
    const finalUrl = buildFinalUrl(target, utm ?? null, clientClickId);
    if (cloak && onCloak) {
      onCloak(finalUrl, cloak.banner);
      return;
    }
    window.location.replace(finalUrl);
  } else {
    window.location.replace("/");
  }
}



type BioProfileRow = BioViewData & {
  facebook_pixel_id: string | null;
  google_analytics_id: string | null;
};

type BlockRow = {
  id: string;
  block_type: string;
  config: Record<string, unknown> | null;
  display_order: number;
  link_short_code: string | null;
  link_original_url: string | null;
  link_title: string | null;
};

function RootSlug() {
  const loaderData = Route.useLoaderData();
  const { shortCode } = Route.useParams();
  // Social crawler path: render a static, meta-only page (never touches the
  // redirect flow). Real users never hit this branch — the loader returns
  // null for anything that isn't a known crawler UA.
  if (loaderData) {
    return <BotOgPage data={loaderData} />;
  }
  const [status, setStatus] = useState<RedirectStatus>("checking");
  const [retryAfter, setRetryAfter] = useState<number | null>(null);
  const [ipHash, setIpHash] = useState<string | undefined>(undefined);
  const [domainId, setDomainId] = useState<string | null>(null);
  const [custom404Url, setCustom404Url] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [showLoader, setShowLoader] = useState(false);
  const [cloak, setCloakState] = useState<{ url: string; banner: CloakBanner | null } | null>(null);

  // Only reveal the verification animation if the redirect takes noticeably
  // long — keeps fast redirects visually instant (no flash of the loader).
  useEffect(() => {
    const t = window.setTimeout(() => setShowLoader(true), 450);
    return () => window.clearTimeout(t);
  }, []);

  // Bio page state (only used when status === "bio")
  const [bioProfile, setBioProfile] = useState<BioProfileRow | null>(null);
  const [bioBlocks, setBioBlocks] = useState<BioBlock[]>([]);
  const [domainColors, setDomainColors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // 0) Resolve the incoming hostname to a verified custom_domains row.
      // Falls back to NULL (default domain scope) for the app's own host or
      // any unrecognized host — never errors on hostname resolution.
      //
      // Multi-domain resolution:
      //   • Host = "bio.<verified-custom-domain>" → bio-subdomain mode.
      //       Skip short_code lookup entirely (subdomain host is exclusively
      //       for bio pages) and look up bio_pages with use_subdomain = true.
      //   • Host = "<verified-custom-domain>" (root) → short_code first, then
      //       bio_pages with use_subdomain = false.
      //   • Default lovable.app / anything else → NULL domain scope,
      //       use_subdomain = false (unchanged behavior).
      let resolvedDomainId: string | null = null;
      let bioSubdomainMode = false;
      try {
        const host =
          typeof window !== "undefined"
            ? viaHost(window.location.hostname, window.location.search)
            : "";
        if (host) {
          // Try "bio." prefix first
          if (host.toLowerCase().startsWith("bio.")) {
            const rest = host.slice(4);
            if (rest.length > 0) {
              const { data: subRows, error: subErr } = await supabase.rpc(
                "get_domain_status_by_hostname",
                { _host: rest },
              );
              if (subErr) throw subErr;
              const subRow = Array.isArray(subRows) ? subRows[0] : null;
              if (!subRow) {
                // Case 3: bio.<unknown-domain> — treat like a dead destination.
                if (!cancelled) window.location.replace("/");
                return;
              }
              if (subRow.verification_status !== "verified") {
                // Case 1: domain exists but not verified.
                if (!cancelled) setStatus("domain-not-connected");
                return;
              }
              resolvedDomainId = subRow.id as string;
              bioSubdomainMode = true;
              const c404 = (subRow as { custom_404_url?: string | null }).custom_404_url;
              if (c404) setCustom404Url(c404);
            }
          }
          if (!resolvedDomainId && !bioSubdomainMode) {
            const { data: hostRows, error: hostErr } = await supabase.rpc(
              "get_domain_status_by_hostname",
              { _host: host },
            );
            if (hostErr) throw hostErr;
            const hostRow = Array.isArray(hostRows) ? hostRows[0] : null;
            if (hostRow) {
              if (hostRow.verification_status !== "verified") {
                // Case 1: root custom domain, not verified yet.
                if (!cancelled) setStatus("domain-not-connected");
                return;
              }
              resolvedDomainId = hostRow.id as string;
              const c404 = (hostRow as { custom_404_url?: string | null }).custom_404_url;
              if (c404) setCustom404Url(c404);
            }
            // Not in custom_domains → default-domain scope (unchanged).
          }
        }
      } catch {
        // Case 4: any lookup failure → fall back to default-domain behavior.
        resolvedDomainId = null;
        bioSubdomainMode = false;
      }
      if (cancelled) return;
      setDomainId(resolvedDomainId);

      // 1) Short link redirect lookup — SKIP on a bio-subdomain host
      //    (that host is bio-only, so shortCode is treated as a username).
      if (!bioSubdomainMode) {
        const { data, error } = await supabase.rpc("get_link_for_redirect", {
          p_short_code: shortCode,
          p_domain_id: resolvedDomainId ?? undefined,
        });

        if (cancelled) return;
        const row = Array.isArray(data) ? data[0] : null;

        if (!error && row) {
          setStatus("redirect-loading");

          let localIpHash: string | undefined;
          const clientKey = getClientKey();
          if (clientKey) {
            try {
              localIpHash = await hashKey(clientKey);
            } catch {
              localIpHash = undefined;
            }
          }
          if (cancelled) return;
          setIpHash(localIpHash);

          if (localIpHash) {
            const rlSetting = await getRateLimitSetting("redirect");
            if (cancelled) return;
            const { data: allowed } = await supabase.rpc("check_redirect_rate_limit", {
              _ip_hash: localIpHash,
              _max_actions: rlSetting.max_actions,
              _window_seconds: rlSetting.window_seconds,
            });
            if (cancelled) return;
            if (allowed === false) {
              const { data: retry } = await supabase.rpc(
                "get_redirect_rate_retry_seconds",
                { _ip_hash: localIpHash, _window_seconds: rlSetting.window_seconds },
              );
              if (cancelled) return;
              setRetryAfter(typeof retry === "number" ? retry : rlSetting.window_seconds);
              setStatus("rate-limited");
              return;
            }
          }

          if (row.not_yet_active) {
            setStatus("not-yet-active");
            return;
          }
          if (row.has_password) {
            setStatus("password");
            return;
          }
          if (!row.original_url) {
            setStatus("not-found");
            return;
          }
          if (cancelled) return;
          // Fast-path: for links with no custom redirect rules configured
          // (the overwhelming majority), skip the server rule lookup entirely
          // and use original_url exactly as before. When rules exist, ask the
          // edge fn for the most-specific matching rule's URL; if it returns
          // one, use it as the primary target (backups + liveness still
          // apply). Failure/timeout falls back to original_url.
          let primaryTarget: string = row.original_url;
          if ((row as { has_redirect_rules?: boolean }).has_redirect_rules) {
            const linkId = (row as { link_id?: string | null }).link_id ?? null;
            const ruleUrl = await resolveRuleTarget(linkId);
            if (cancelled) return;
            if (ruleUrl) primaryTarget = ruleUrl;
          }
          const cloakSetup = extractCloakSetup(row);
          await resolveAndRedirect(
            shortCode,
            [primaryTarget, row.backup_url_1, row.backup_url_2],
            localIpHash,
            resolvedDomainId,
            row.fb_pixel_id,
            row.google_ads_id,
            (row as { ga_measurement_id?: string | null }).ga_measurement_id ?? null,
            (row as { track_conversions?: boolean | null }).track_conversions ?? false,
            row as UtmParams,
            cloakSetup,
            (target, banner) => {
              setCloakState({ url: target, banner });
              setStatus("cloaked");
            },
          );

          return;
        }
      }


      // 2) Bio page lookup (scoped to resolved domain + subdomain mode).
      const bioDomainArg = resolvedDomainId ?? undefined;
      const bioRpcArgs = {
        _username: shortCode,
        _domain_id: bioDomainArg,
        _use_subdomain: bioSubdomainMode,
      } as { _username: string; _domain_id?: string; _use_subdomain?: boolean };
      const [{ data: pageData, error: pageErr }, { data: blockData }] = await Promise.all([
        supabase.rpc("get_bio_page", bioRpcArgs as never),
        supabase.rpc("get_bio_page_blocks", bioRpcArgs as never),
      ]);

      if (cancelled) return;
      const rows = (pageData ?? []) as Array<BioProfileRow>;
      if (pageErr || rows.length === 0 || !rows[0]?.username) {
        setStatus("not-found");
        return;
      }
      const first = rows[0];
      setBioProfile({
        display_name: first.display_name,
        avatar_url: first.avatar_url,
        bio_text: first.bio_text,
        username: first.username,
        theme_preset: first.theme_preset,
        background_color: first.background_color,
        gradient_color: first.gradient_color,
        background_image_url: first.background_image_url,
        text_color: first.text_color,
        font_family: first.font_family,
        display_template: first.display_template,
        show_cookie_consent: first.show_cookie_consent,
        show_adult_warning: first.show_adult_warning,
        show_verified_icon: first.show_verified_icon,
        show_share_button: first.show_share_button,
        show_header: (first as unknown as { show_header?: boolean }).show_header,
        show_footer: (first as unknown as { show_footer?: boolean }).show_footer,
        brand_hover_enabled: (first as unknown as { brand_hover_enabled?: boolean }).brand_hover_enabled,
        brand_hover_style: (first as unknown as { brand_hover_style?: string }).brand_hover_style as never,
        facebook_pixel_id: first.facebook_pixel_id,
        google_analytics_id: first.google_analytics_id,
      });
      const mapped: BioBlock[] = ((blockData ?? []) as BlockRow[]).map((r) => ({
        id: r.id,
        type: r.block_type as BioBlock["type"],
        config: (r.config ?? {}) as BioBlock["config"],
        display_order: r.display_order,
        link_short_code: r.link_short_code,
        link_original_url: r.link_original_url,
        link_title: r.link_title,
      }));
      setBioBlocks(mapped);
      setStatus("bio");
      void supabase.rpc("log_bio_page_view", bioRpcArgs as never).then(() => {}, () => {});

      // Load cached brand colors for link_button destination domains.
      const domains = Array.from(new Set(
        mapped
          .filter((b) => b.type === "link_button" && !!b.link_original_url)
          .map((b) => {
            try {
              const raw = b.link_original_url!;
              return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname
                .toLowerCase().replace(/^www\./, "");
            } catch { return null; }
          })
          .filter((h): h is string => !!h),
      ));
      if (domains.length > 0) {
        const { data: colorRows } = await supabase
          .from("domain_brand_colors")
          .select("domain, color_hex")
          .in("domain", domains);
        if (!cancelled && colorRows) {
          const map: Record<string, string> = {};
          for (const r of colorRows) map[(r as { domain: string }).domain] = (r as { color_hex: string }).color_hex;
          setDomainColors(map);
        }
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [shortCode]);

  // Inject FB Pixel / GA4 scripts for bio pages when configured.
  useEffect(() => {
    if (status !== "bio" || !bioProfile) return;
    const cleanups: Array<() => void> = [];

    const fbId = bioProfile.facebook_pixel_id?.trim();
    if (fbId) {
      const s = document.createElement("script");
      s.id = "bio-fb-pixel";
      s.async = true;
      s.innerHTML = `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(fbId)});
fbq('track', 'PageView');`;
      document.head.appendChild(s);
      cleanups.push(() => s.remove());
    }

    const gaId = bioProfile.google_analytics_id?.trim();
    if (gaId) {
      const s1 = document.createElement("script");
      s1.id = "bio-ga-loader";
      s1.async = true;
      s1.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      document.head.appendChild(s1);
      const s2 = document.createElement("script");
      s2.id = "bio-ga-init";
      s2.innerHTML = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(gaId)});`;
      document.head.appendChild(s2);
      cleanups.push(() => {
        s1.remove();
        s2.remove();
      });
    }

    return () => {
      for (const c of cleanups) c();
    };
  }, [status, bioProfile?.facebook_pixel_id, bioProfile?.google_analytics_id]);

  const hideBioHeader = status === "bio" && bioProfile?.show_header === false;
  const hideBioFooter = status === "bio" && bioProfile?.show_footer === false;

  useEffect(() => {
    setBioHeaderHidden(hideBioHeader);
    return () => setBioHeaderHidden(false);
  }, [hideBioHeader]);

  useEffect(() => {
    if (status === "bio" && bioProfile) {
      document.title = `@${bioProfile.username} — Bio`;
    }
  }, [status, bioProfile?.username]);

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (cooldownUntil && Date.now() < cooldownUntil) {
      const secs = Math.ceil((cooldownUntil - Date.now()) / 1000);
      setPwError(`Too many attempts. Try again in ${secs}s.`);
      return;
    }
    if (!password) {
      setPwError("Enter the password");
      return;
    }
    setVerifying(true);
    const { data, error } = await supabase.rpc(
      "verify_link_password_with_backups",
      { _short_code: shortCode, _password: password, _domain_id: domainId ?? undefined },
    );
    setVerifying(false);
    if (error) {
      setPwError("Could not verify password, please try again");
      return;
    }
    const row = Array.isArray(data) ? data[0] : null;
    const url = row?.original_url ?? null;
    if (!url) {
      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setCooldownUntil(Date.now() + 15_000);
        setPwError("Incorrect password. Too many attempts — please wait 15s before trying again.");
      } else {
        setPwError("Incorrect password, please try again");
      }
      return;
    }
    setStatus("redirect-loading");
    // After password unlock, apply the same redirect-rule flow. Look up
    // link_id + has_redirect_rules cheaply via get_link_for_redirect (which
    // doesn't leak the destination for password-protected links but does
    // return the metadata we need to decide whether to consult the rules).
    let primaryTarget: string = url;
    let cloakSetup: CloakSetup | null = null;
    try {
      const { data: metaRows } = await supabase.rpc("get_link_for_redirect", {
        p_short_code: shortCode,
        p_domain_id: domainId ?? undefined,
      });
      const meta = Array.isArray(metaRows) ? metaRows[0] : null;
      if (meta && (meta as { has_redirect_rules?: boolean }).has_redirect_rules) {
        const linkId = (meta as { link_id?: string | null }).link_id ?? null;
        const ruleUrl = await resolveRuleTarget(linkId);
        if (ruleUrl) primaryTarget = ruleUrl;
      }
      if (meta) cloakSetup = extractCloakSetup(meta);
    } catch {
      // fall through — keep default target
    }
    await resolveAndRedirect(
      shortCode,
      [primaryTarget, row?.backup_url_1, row?.backup_url_2],
      ipHash,
      domainId,
      row?.fb_pixel_id,
      row?.google_ads_id,
      (row as { ga_measurement_id?: string | null } | null | undefined)?.ga_measurement_id ?? null,
      (row as { track_conversions?: boolean | null } | null | undefined)?.track_conversions ?? false,
      (row ?? null) as UtmParams | null,
      cloakSetup,
      (target, banner) => {
        setCloakState({ url: target, banner });
        setStatus("cloaked");
      },
    );

  };


  if (status === "cloaked" && cloak) {
    return <CloakedView targetUrl={cloak.url} banner={cloak.banner} />;
  }

  if (status === "checking" || status === "redirect-loading") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-background"
        role="status"
        aria-live="polite"
      >
        {showLoader && (
          <div
            className="flex flex-col items-center gap-5 motion-safe:animate-fade-in"
            style={{ ["--tw-enter-opacity" as never]: 0 }}
          >
            <div className="relative flex h-16 w-16 items-center justify-center">
              {/* Breathing halo */}
              <span
                aria-hidden
                className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl motion-safe:animate-pulse"
              />
              <span
                aria-hidden
                className="absolute inset-0 rounded-2xl ring-1 ring-primary/30 motion-safe:animate-ping"
                style={{ animationDuration: "2.4s" }}
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary-glow shadow-[0_8px_24px_-6px_var(--primary-glow)]">
                <ShieldCheck
                  className="h-6 w-6 text-primary-foreground motion-safe:animate-pulse"
                  aria-hidden="true"
                />
              </div>
            </div>
            <span className="text-sm text-muted-foreground">
              Verifying secure link…
            </span>
            <p className="max-w-xs text-center text-xs text-muted-foreground/80">
              This will only take a moment. Some destination sites may show their own quick security check before loading.
            </p>
            {/* Indeterminate progress bar */}
            <div
              className="relative h-1 w-48 overflow-hidden rounded-full bg-muted"
              aria-hidden
            >
              <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent motion-safe:animate-[lcinoly-indeterminate_1.4s_ease-in-out_infinite]" />
            </div>
            <span className="sr-only">Verifying secure link, redirecting shortly…</span>
          </div>
        )}
        <style>{`
          @keyframes lcinoly-indeterminate {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(300%); }
          }
        `}</style>
      </div>
    );
  }

  if (status === "domain-not-connected") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary-glow shadow-[0_8px_24px_-6px_var(--primary-glow)]">
            <Link2 className="h-5 w-5 text-primary-foreground" aria-hidden="true" />
          </div>
          <span className="mb-3 block text-[10px] font-medium uppercase tracking-[0.24em] text-muted-foreground">
            Lcinoly
          </span>
          <h1 className="text-2xl font-semibold text-foreground">
            This domain isn't fully connected yet
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The domain owner hasn't finished setting it up. Please check back shortly.
          </p>
          <div className="mt-6">
            <Button asChild variant="outline">
              <Link to="/">Go to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }


  if (status === "rate-limited") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10">
            <AlertCircle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Too many redirects</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You've followed a lot of short links recently.{" "}
            {retryAfter && retryAfter > 0
              ? `Please try again in ${formatRetryAfter(retryAfter)}.`
              : "Please wait a minute and try again."}
          </p>
          <div className="mt-6">
            <Button asChild variant="outline">
              <Link to="/">Go to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (status === "password") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-2xl font-semibold text-foreground">
              This link is password protected
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter the password to continue to the destination.
            </p>
          </div>
          <form onSubmit={handleSubmitPassword} className="mt-6 space-y-3">
            <Input
              type="password"
              autoComplete="current-password"
              autoFocus
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!pwError}
              className="h-11 rounded-lg"
              disabled={verifying}
            />
            {pwError && <p className="text-sm text-destructive">{pwError}</p>}
            <Button type="submit" className="w-full h-11" disabled={verifying}>
              {verifying ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying…
                </>
              ) : (
                "Continue"
              )}
            </Button>
          </form>
        </div>
      </div>
    );
  }

  if (status === "bio" && bioProfile) {
    const minH = hideBioHeader ? "min-h-screen" : "min-h-[calc(100vh-3.5rem)]";
    return (
      <div className={`flex flex-col ${minH}`}>
        <div className="flex-1">
          <BioPageView profile={bioProfile} blocks={bioBlocks} domainColors={domainColors} />
        </div>
        {!hideBioFooter && (
          <p className="py-6 text-center text-[10px] uppercase tracking-widest opacity-40">
            Powered by <Link to="/" className="hover:opacity-80">Lcinoly</Link>
          </p>
        )}
      </div>
    );
  }

  if (status === "not-yet-active") {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Clock className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">
            This link isn't active yet
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The owner has scheduled this short link for a later time. Please check back soon.
          </p>
          <div className="mt-6">
            <Button asChild variant="outline">
              <Link to="/">Go to Homepage</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Not-found: if the custom domain configured a custom_404_url, redirect
  // there instead of showing the built-in message. Otherwise render default.
  if (status === "not-found" && custom404Url) {
    if (typeof window !== "undefined") {
      window.location.replace(custom404Url);
    }
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-background"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-6 w-6 text-destructive" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground">
          This link doesn't exist or has expired
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The short link or bio page you're looking for isn't available.
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link to="/">Go to Homepage</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

// Minimal, crawler-friendly page. OG/Twitter meta tags are emitted by head();
// the body just provides a visible link plus a same-URL meta refresh for the
// rare crawler that also fetches body content or a curious human who lands
// here via a debugger tool.
function BotOgPage({ data }: { data: BotOgData }) {
  const title = data.title ?? "";
  const description = data.description ?? "";
  const image = data.image ?? "";
  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-lg items-center justify-center px-4">
      <article className="w-full space-y-3 rounded-xl border border-border/60 bg-card p-5">
        {image ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <img
            src={image}
            alt=""
            className="h-56 w-full rounded-lg object-cover"
          />
        ) : null}
        {title ? <h1 className="text-xl font-semibold">{title}</h1> : null}
        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
        {data.destination ? (
          <p className="text-xs">
            <a href={data.destination} className="text-primary underline">
              Continue to destination
            </a>
          </p>
        ) : null}
      </article>
    </div>
  );
}
