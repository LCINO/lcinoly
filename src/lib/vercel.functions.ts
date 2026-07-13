import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------- shared shapes ----------

export type VercelVerificationRecord = {
  type: string;
  domain: string;
  value: string;
  reason?: string;
};

export type VercelSuggestedRecord = {
  type: "A" | "CNAME";
  name: string; // "@" for apex, sub label otherwise
  value: string;
};

export type VercelDomainStatus = {
  verified: boolean;
  misconfigured: boolean;
  verification: VercelVerificationRecord[];
  suggestedRecords: VercelSuggestedRecord[];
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

function suggestedRecordsFor(domain: string): VercelSuggestedRecord[] {
  const labels = domain.split(".");
  // apex = exactly 2 labels (example.com) — subdomains everything else
  if (labels.length <= 2) {
    return [{ type: "A", name: "@", value: "76.76.21.21" }];
  }
  const sub = labels.slice(0, labels.length - 2).join(".");
  return [{ type: "CNAME", name: sub, value: "cname.vercel-dns.com" }];
}

type VercelCreds = { token: string; projectId: string; teamId: string };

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

async function loadVercelCreds(supabase: ServerSupabase): Promise<VercelCreds> {
  // Admin-only SECURITY DEFINER RPC returns creds; caller has already been
  // asserted admin by assertAdminCaller, and the RPC itself re-checks.
  const { data, error } = await supabase.rpc("get_vercel_credentials");
  if (error) {
    const msg = (error as { message?: string }).message ?? "unknown error";
    throw new Error(`Failed to load Vercel credentials: ${msg}`);
  }
  const row = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
  const token = String(row?.vercel_token ?? "").trim();
  const projectId = String(row?.vercel_project_id ?? "").trim();
  const teamId = String(row?.vercel_team_id ?? "").trim();
  if (!token || !projectId || !teamId) {
    throw new Error(
      "Vercel integration is not fully configured. Set Token, Project ID, and Team ID in Admin → Integrations.",
    );
  }
  return { token, projectId, teamId };
}

function withTeam(url: string, teamId: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}teamId=${encodeURIComponent(teamId)}`;
}

async function vercelFetch(
  path: string,
  creds: VercelCreds,
  init: RequestInit = {},
): Promise<{ status: number; body: unknown }> {
  const url = withTeam(`https://api.vercel.com${path}`, creds.teamId);
  const res = await fetch(url, {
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

function vercelErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const err = (body as { error?: { message?: string; code?: string } }).error;
    if (err?.message) return err.message;
    if (err?.code) return `Vercel error: ${err.code}`;
  }
  return fallback;
}

type VercelProjectDomainResponse = {
  name?: string;
  verified?: boolean;
  verification?: VercelVerificationRecord[];
};

type VercelDomainConfigResponse = {
  misconfigured?: boolean;
};

async function readDomainStatus(
  domain: string,
  creds: VercelCreds,
  seed?: VercelProjectDomainResponse,
): Promise<VercelDomainStatus> {
  let projectDomain: VercelProjectDomainResponse | null = seed ?? null;
  if (!projectDomain) {
    const r = await vercelFetch(
      `/v9/projects/${encodeURIComponent(creds.projectId)}/domains/${encodeURIComponent(domain)}`,
      creds,
    );
    if (r.status >= 200 && r.status < 300) {
      projectDomain = r.body as VercelProjectDomainResponse;
    }
  }

  const config = await vercelFetch(
    `/v6/domains/${encodeURIComponent(domain)}/config`,
    creds,
  );
  const cfg =
    config.status >= 200 && config.status < 300
      ? (config.body as VercelDomainConfigResponse)
      : null;

  return {
    verified: Boolean(projectDomain?.verified),
    misconfigured: Boolean(cfg?.misconfigured),
    verification: Array.isArray(projectDomain?.verification)
      ? projectDomain!.verification!
      : [],
    suggestedRecords: suggestedRecordsFor(domain),
  };
}

// ---------- server functions ----------

export const vercelAddDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<VercelDomainStatus> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);
    const creds = await loadVercelCreds(sb);

    const res = await vercelFetch(
      `/v10/projects/${encodeURIComponent(creds.projectId)}/domains`,
      creds,
      { method: "POST", body: JSON.stringify({ name: data.domain }) },
    );

    // Treat "already added to this project" (409 domain_already_in_use with
    // same project) as success — we still want to fetch and return the status.
    let projectDomain: VercelProjectDomainResponse | undefined;
    if (res.status >= 200 && res.status < 300) {
      projectDomain = res.body as VercelProjectDomainResponse;
    } else if (res.status === 409) {
      // Domain already exists somewhere. Try reading it under this project — if
      // that succeeds, it's already on this project and we can proceed.
      const existing = await vercelFetch(
        `/v9/projects/${encodeURIComponent(creds.projectId)}/domains/${encodeURIComponent(data.domain)}`,
        creds,
      );
      if (existing.status >= 200 && existing.status < 300) {
        projectDomain = existing.body as VercelProjectDomainResponse;
      } else {
        throw new Error(
          vercelErrorMessage(
            res.body,
            "This domain is already in use by another Vercel project or team.",
          ),
        );
      }
    } else {
      throw new Error(vercelErrorMessage(res.body, `Vercel returned ${res.status}`));
    }

    return readDomainStatus(data.domain, creds, projectDomain);
  });

export const vercelCheckDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<VercelDomainStatus> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);
    const creds = await loadVercelCreds(sb);

    // Trigger a fresh verification attempt (ignore body — status is authoritative
    // via /domains/{domain}).
    await vercelFetch(
      `/v9/projects/${encodeURIComponent(creds.projectId)}/domains/${encodeURIComponent(data.domain)}/verify`,
      creds,
      { method: "POST" },
    );

    return readDomainStatus(data.domain, creds);
  });

export const vercelRemoveDomain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => domainSchema.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const sb = context.supabase as unknown as ServerSupabase;
    await assertAdminCaller(sb, context.userId);
    const creds = await loadVercelCreds(sb);

    const res = await vercelFetch(
      `/v9/projects/${encodeURIComponent(creds.projectId)}/domains/${encodeURIComponent(data.domain)}`,
      creds,
      { method: "DELETE" },
    );

    // 404 = already gone on Vercel's side, treat as success so local cleanup
    // can still proceed.
    if (res.status === 404 || (res.status >= 200 && res.status < 300)) {
      return { ok: true };
    }
    throw new Error(vercelErrorMessage(res.body, `Vercel returned ${res.status}`));
  });
