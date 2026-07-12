// Heuristic URL safety check for short-link creation.
// This is a client-side deny-list — not a substitute for a Safe Browsing API,
// but blocks the obviously-bad patterns (IP literals, punycode homographs,
// well-known phishing keywords, redirect loops through other shorteners).

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
]);

// Well-known shortener hosts — creating a short link that points to another
// shortener is a common abuse loop.
const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "adf.ly",
  "shorte.st",
  "cutt.ly",
  "rebrand.ly",
  "rb.gy",
]);

const SUSPICIOUS_KEYWORDS = [
  "phishing",
  "malware",
  "verify-account",
  "account-verify",
  "login-verify",
  "webscr",
  "wp-login",
  "confirm-identity",
];

// IPv4 literal
const IPV4_RE = /^(\d{1,3}\.){3}\d{1,3}$/;

export type SafetyResult =
  | { safe: true }
  | { safe: false; reason: string };

export function checkUrlSafety(rawUrl: string): SafetyResult {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { safe: false, reason: "Invalid URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { safe: false, reason: "Only http and https URLs are allowed." };
  }

  const host = url.hostname.toLowerCase();

  if (BLOCKED_HOSTS.has(host)) {
    return { safe: false, reason: "Local or loopback addresses are not allowed." };
  }

  if (IPV4_RE.test(host)) {
    return { safe: false, reason: "Direct IP address destinations are not allowed." };
  }

  // Punycode / IDN homograph attack indicator
  if (host.includes("xn--")) {
    return {
      safe: false,
      reason: "This domain uses punycode, which is often used for phishing.",
    };
  }

  if (SHORTENER_HOSTS.has(host)) {
    return {
      safe: false,
      reason: "Pointing to another URL shortener is not allowed.",
    };
  }

  const lower = rawUrl.toLowerCase();
  for (const kw of SUSPICIOUS_KEYWORDS) {
    if (lower.includes(kw)) {
      return {
        safe: false,
        reason: `Destination contains a suspicious pattern ("${kw}").`,
      };
    }
  }

  // Excessive subdomain nesting is a phishing signal
  if (host.split(".").length > 6) {
    return {
      safe: false,
      reason: "This domain has an unusually deep subdomain chain.",
    };
  }

  return { safe: true };
}

export function faviconUrlFor(rawUrl: string, size = 64): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=${size}`;
  } catch {
    return null;
  }
}
