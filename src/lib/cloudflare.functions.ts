// ============= Full file contents =============

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------- shared shapes ----------

export type CfVerificationRecord = {
  type: "TXT" | "CNAME";
  name: string;
  value: string;
};

export type CloudflareDomainStatus = {
  hostnameId: string | null;
  // Custom hostname lifecycle status: pending | active | moved | deleted
  hostnameStatus: string;
  // SSL validation status: pending_validation | active | ...
  sslStatus: string;
  // Certificate issuance status: pending_validation | pending_issuance | active | ...
  certificateStatus: string;
  verified: boolean;
  verificationRecords: CfVerificationRecord[];
  // Apex of the SaaS zone — customers CNAME their hostname here.
  cnameTarget: string;
};

// ---------- helpers (server-only, live in handlers) ----------

const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
const domainSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => DOMAIN_RE.test(v), "Invalid domain"),
});

type CloudflareCreds = { token: string; accountId: string; zoneId: string };

type ServerSupabase = {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};

async function assertAdminCaller(
  supabase: ServerSupabase,
  userId: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || data !== true) {
    throw new Response("Forbidden", { status: 403 });
  }
}

async function loadCloudflareCreds(
  supabase: ServerSupabase,
): Promise<CloudflareCreds> {
  // Admin-only SECURITY DEFINER RPC returns creds; caller has already been
  // asserted admin by assertAdminCaller, and the RPC itself re-checks.
  const { data, error } = await supabase.rpc("get_cloudflare_credentials");
  if (error) {
    const msg = (error as { message?: string }).message ?? "unknown error";
    throw new Error(`Failed to load Cloudflare credentials: ${msg}`);
  }
  const row = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
  const token = String(row?.cloudflare_api_token ?? "").trim();
  const accountId = String(row?.cloudflare_account_id ?? "").trim();
  const zoneId = String(row?.cloudflare_zone_id ?? "").trim();
  if (!token || !zoneId) {
    throw new Error(
      "Cloudflare integration is not fully configured. Set API Token and Zone ID in Admin → Integrations.",
    );
  }
  return { token, accountId, zoneId };
}

async function cfFetch(
  path: string,
  creds: CloudflareCreds,
  init: RequestInit = {},
): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  let body: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { status: res.status, body };
}

function cfErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const errs = (body as { errors?: Array<{ message?: string; code?: number }> }).errors;
    if (errs?.length && errs[0].message) {
      return errs[0].message;
    }
  }
  return fallback;
}

type CfCustomHostname = {
  id?: string;
  hostname?: string;
  status?: string;
  ssl?: {
    status?: string;
    certificate_status?: string;
    validation_type?: string;
    validation_records?: Array<{
      txt_name?: string;
      txt_value?: string;
      cname?: string;
      cname_target?: string;
    }>;
  };
};

type CfListResponse = {
  success?: boolean;
  errors?: Array<{ message?: string; code?: number }>;
  result?: CfCustomHostname[];
};

type CfEnvelope = {
  success?: boolean;
  errors?: Array<{ message?: string; code?: number }>;
  result?: CfCustomHostname | { name?: string };
};

async function resolveZoneApex(creds: CloudflareCreds): Promise<string> {
  const r = await cfFetch(`/zones/${encodeURIComponent(creds.zoneId)}`, creds);
  if (r.status >= 200 && r.status < 300) {
    const zone = (r.body as CfEnvelope | null)?.result as { name?: string } | undefined;
    if (zone?.name) return zone.name;
  }
  // Fall back to the zone ID itself so the UI still shows something usable.
  return creds.zoneId;
}

function extractRecords(
  hostname: CfCustomHostname,
): CfVerificationRecord[] {
  const records: CfVerificationRecord[] = [];
  const vrs = hostname.ssl?.validation_records ?? [];
  for (const vr of vrs) {
    if (vr.txt_name && vr.txt_value) {
      records.push({ type: "TXT", name: vr.txt_name, value: vr.txt_value });
    } else if (vr.cname && vr.cname_target) {
      records.push({ type: "CNAME", name: vr.cname, value: vr.cname_target });
    }
  }
  // Cloudflare sometimes returns a single CNAME pre-validation record at the
  // ssl level instead of inside validation_records.
  if (records.length === 0 && hostname.ssl?.certificate_status === "pending_validation") {
    // No validation records yet — Cloudflare hasn't issued the challenge.
  }
  return records;
}

function mapToStatus(
  hostname: CfCustomHostname,
  cnameTarget: string,
): CloudflareDomainStatus {
  const hostnameStatus = String(hostname.status ?? "pending");
  const sslStatus = String(hostname.ssl?.status ?? "");
  const certificateStatus = String(hostname.ssl?.certificate_status ?? "");
  const verified = hostnameStatus === "active" && sslStatus === "active";
  return {
    hostnameId: hostname.id ?? null,
    hostnameStatus,
    sslStatus,
    certificateStatus,
    verified,
    verificationRecords: extractRecords(hostname),
    cnameTarget,
  };
}

async function findCustomHostname(
  domain: string,
  creds: CloudflareCreds,
): Promise<CfCustomHostname | null> {
  const r = await cfFetch(
    `/zones/${encodeURIComponent(creds.zoneId)}/custom_hostnames?hostname=${encodeURIComponent(domain)}&per_page=5`,
    creds,
  );
  if (r.status >= 200 && r.status < 300) {
    const list = (r.body as CfListResponse | null)?.result ?? [];
    return list.find((h) => (h.hostname ?? "").toLowerCase() === domain) ?? list[0] ?? null;
  }
  return null;
}

// ---------- server functions ----------

export const cloudflareAddDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<CloudflareDomainStatus> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);
    const creds = await loadCloudflareCreds(sb);
    const cnameTarget = await resolveZoneApex(creds);

    // Register the hostname as a Cloudflare for SaaS Custom Hostname with
    // TXT-based DCV so the UI can display concrete TXT/CNAME challenges.
    const res = await cfFetch(
      `/zones/${encodeURIComponent(creds.zoneId)}/custom_hostnames`,
      creds,
      {
        method: "POST",
        body: JSON.stringify({
          hostname: data.domain,
          ssl: {
            method: "txt",
            type: "dv",
            wildcard: false,
            bundle_method: "optimal",
          },
        }),
      },
    );

    let hostname: CfCustomHostname | undefined;
    if (res.status >= 200 && res.status < 300) {
      hostname = (res.body as CfEnvelope | null)?.result as CfCustomHostname | undefined;
    } else {
      // "Already exists" and similar conflicts are fine — read the existing
      // record and continue so the user still gets the DNS instructions.
      const existing = await findCustomHostname(data.domain, creds);
      if (existing) {
        hostname = existing;
      } else {
        throw new Error(
          cfErrorMessage(res.body, `Cloudflare returned ${res.status}`),
        );
      }
    }

    if (!hostname) {
      throw new Error("Cloudflare did not return a custom hostname record.");
    }
    return mapToStatus(hostname, cnameTarget);
  });

export const cloudflareCheckDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<CloudflareDomainStatus> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);
    const creds = await loadCloudflareCreds(sb);
    const cnameTarget = await resolveZoneApex(creds);

    const hostname = await findCustomHostname(data.domain, creds);
    if (!hostname) {
      throw new Error(
        "This domain has not been added as a Cloudflare Custom Hostname yet.",
      );
    }
    return mapToStatus(hostname, cnameTarget);
  });

export type CloudflareRemoveResult = {
  ok: true;
  // Outcome of the Cloudflare-side cleanup:
  // removed      — custom hostname deleted
  // already_gone — no matching custom hostname existed
  // skipped      — Cloudflare integration not configured; local removal only
  // failed       — Cloudflare API call failed; local removal only
  cloudflare: "removed" | "already_gone" | "skipped" | "failed";
  message?: string;
};

export const cloudflareRemoveDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<CloudflareRemoveResult> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);

    // Fallback: never block local removal on Cloudflare problems — report the
    // cleanup outcome instead so the caller can delete the DB row either way.
    let creds: CloudflareCreds;
    try {
      creds = await loadCloudflareCreds(sb);
    } catch (err) {
      return {
        ok: true,
        cloudflare: "skipped",
        message:
          err instanceof Error ? err.message : "Cloudflare is not configured",
      };
    }

    let hostname: CfCustomHostname | null;
    try {
      hostname = await findCustomHostname(data.domain, creds);
    } catch (err) {
      return {
        ok: true,
        cloudflare: "failed",
        message:
          err instanceof Error ? err.message : "Cloudflare lookup failed",
      };
    }
    if (!hostname?.id) {
      // Already gone on Cloudflare's side — local cleanup can proceed.
      return { ok: true, cloudflare: "already_gone" };
    }

    let res: { status: number; body: unknown };
    try {
      res = await cfFetch(
        `/zones/${encodeURIComponent(creds.zoneId)}/custom_hostnames/${encodeURIComponent(hostname.id)}`,
        creds,
        { method: "DELETE" },
      );
    } catch (err) {
      return {
        ok: true,
        cloudflare: "failed",
        message:
          err instanceof Error ? err.message : "Cloudflare request failed",
      };
    }

    // 404 = already gone; treat as success so local cleanup can still proceed.
    if (res.status === 404 || (res.status >= 200 && res.status < 300)) {
      return { ok: true, cloudflare: "removed" };
    }
    return {
      ok: true,
      cloudflare: "failed",
      message: cfErrorMessage(res.body, `Cloudflare returned ${res.status}`),
    };
  });
