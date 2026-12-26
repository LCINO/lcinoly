// Checks for a domain that keeps its own website: the owner proves control with
// a DNS TXT record, and the router Worker or WordPress plugin proves that
// short links will actually be answered there.

export type WebsiteDomainCheck = {
  dns: boolean;
  connected: boolean;
};

export const txtName = (domain: string) => `_lcinoly.${domain}`;
export const txtValue = (domainId: string) => `lcinoly-verify=${domainId}`;

const TIMEOUT_MS = 8000;

async function hasTxt(domain: string, value: string, fetcher: typeof fetch): Promise<boolean> {
  try {
    const res = await fetcher(
      `https://cloudflare-dns.com/dns-query?type=TXT&name=${encodeURIComponent(txtName(domain))}`,
      { headers: { accept: "application/dns-json" }, signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    const body = (await res.json()) as { Answer?: { data?: string }[] };
    // TXT data arrives quoted, possibly split into several quoted chunks.
    return (body.Answer ?? []).some((a) => a.data?.replace(/"\s*"|"/g, "") === value);
  } catch {
    return false;
  }
}

async function answers(domain: string, fetcher: typeof fetch): Promise<boolean> {
  try {
    const res = await fetcher(`https://${domain}/_lcinoly-check`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { lcinoly?: unknown };
    return typeof body.lcinoly === "string";
  } catch {
    return false;
  }
}

export async function checkWebsiteDomain(
  domain: string,
  domainId: string,
  fetcher: typeof fetch = fetch,
): Promise<WebsiteDomainCheck> {
  const [dns, connected] = await Promise.all([
    hasTxt(domain, txtValue(domainId), fetcher),
    answers(domain, fetcher),
  ]);
  return { dns, connected };
}
