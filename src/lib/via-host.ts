/**
 * The domain router sends links that need a screen of their own to the app as
 * `/<slug>?via=<domain>`, so they are still looked up on that domain. Only the
 * app's own hosts honour it.
 */
export function viaHost(host: string, search: string | undefined): string {
  const appHost =
    /^(lcinoly\.lcino\.com|localhost|127\.0\.0\.1|[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev)(:\d+)?$/i;
  if (!appHost.test(host ?? "")) return host;
  const via = new URLSearchParams(search ?? "").get("via")?.trim().toLowerCase();
  return via && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(via) ? via : host;
}
