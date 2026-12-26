// A small, stateless OAuth 2.1 authorization server (PKCE only, public clients)
// in front of Supabase Auth. Each connected app gets its own Supabase session,
// so row level security applies to everything it does.
import { open, seal, sha256base64url } from "./crypto";
import { agentEnv, json } from "./env";

type Client = { name: string; redirect_uris: string[] };
type Session = { access_token: string; refresh_token: string; expires_in: number };
type Code = {
  session: Session;
  client_id: string;
  redirect_uri: string;
  challenge: string;
  exp: number;
};
export type Access = { token: string; sub: string; email: string; exp: number };

const CODE_TTL = 120;

const now = () => Math.floor(Date.now() / 1000);

const oauthError = (error: string, description: string, status = 400) =>
  json({ error, error_description: description }, status);

export function metadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["links"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  };
}

export function resourceMetadata(origin: string) {
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    scopes_supported: ["links"],
    bearer_methods_supported: ["header"],
    resource_name: "Lcinoly",
  };
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** https, loopback http, or a native app scheme. Never a script or data URL. */
export function isAllowedRedirect(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return LOOPBACK.has(url.hostname);
  return !["javascript:", "data:", "file:", "blob:", "vbscript:", "about:"].includes(url.protocol);
}

/** Native apps pick a random loopback port, so the port is ignored there (RFC 8252). */
function redirectMatches(registered: string[], requested: string): boolean {
  if (!isAllowedRedirect(requested)) return false;
  return registered.some((entry) => {
    if (entry === requested) return true;
    try {
      const a = new URL(entry);
      const b = new URL(requested);
      if (a.protocol !== "http:" || !LOOPBACK.has(a.hostname)) return false;
      a.port = "";
      b.port = "";
      return a.href === b.href;
    } catch {
      return false;
    }
  });
}

async function loadClient(secret: string, clientId: string): Promise<Client | null> {
  if (clientId.startsWith("lcc_")) return open<Client>(secret, "client", clientId);
  // Client ID Metadata Document: the client id is the URL of its own description.
  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.pathname === "/") return null;
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      client_id?: string;
      client_name?: string;
      redirect_uris?: unknown;
    };
    if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) return null;
    return {
      name: String(doc.client_name ?? url.hostname).slice(0, 80),
      redirect_uris: doc.redirect_uris.filter((u): u is string => typeof u === "string"),
    };
  } catch {
    return null;
  }
}

async function register(request: Request, secret: string): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    client_name?: unknown;
    redirect_uris?: unknown;
  } | null;
  const uris = body?.redirect_uris;
  if (
    !Array.isArray(uris) ||
    uris.length === 0 ||
    uris.length > 10 ||
    !uris.every((u) => typeof u === "string" && u.length <= 500 && isAllowedRedirect(u))
  ) {
    return oauthError("invalid_redirect_uri", "Provide 1 to 10 https or loopback redirect URIs.");
  }
  const client: Client = {
    name: String(body?.client_name ?? "An app").slice(0, 80),
    redirect_uris: uris as string[],
  };
  return json(
    {
      client_id: await seal(secret, "client", client),
      client_name: client.name,
      redirect_uris: client.redirect_uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    201,
  );
}

async function supabaseRefresh(refreshToken: string): Promise<Session | null> {
  const { supabaseUrl, supabaseKey } = agentEnv();
  const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: supabaseKey, "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) return null;
  const s = (await res.json()) as Partial<Session>;
  if (!s.access_token || !s.refresh_token) return null;
  return {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_in: s.expires_in ?? 3600,
  };
}

function claims(jwt: string): { sub: string; email: string } {
  const part = jwt.split(".")[1] ?? "";
  const bytes = Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
  const data = JSON.parse(new TextDecoder().decode(bytes)) as { sub?: string; email?: string };
  return { sub: data.sub ?? "", email: data.email ?? "" };
}

async function tokenResponse(secret: string, clientId: string, session: Session) {
  const access: Access = {
    token: session.access_token,
    ...claims(session.access_token),
    exp: now() + session.expires_in,
  };
  return json({
    access_token: await seal(secret, "access", access),
    token_type: "Bearer",
    expires_in: session.expires_in,
    refresh_token: await seal(secret, "refresh", {
      client_id: clientId,
      token: session.refresh_token,
    }),
    scope: "links",
  });
}

async function token(request: Request, secret: string): Promise<Response> {
  const form = new URLSearchParams(await request.text());
  const clientId = form.get("client_id") ?? "";
  const grant = form.get("grant_type");

  if (grant === "authorization_code") {
    const code = await open<Code>(secret, "code", form.get("code") ?? "");
    if (!code || code.exp < now()) return oauthError("invalid_grant", "The code has expired.");
    if (code.client_id !== clientId || code.redirect_uri !== form.get("redirect_uri")) {
      return oauthError("invalid_grant", "The code was issued to a different client.");
    }
    const verifier = form.get("code_verifier") ?? "";
    if (!verifier || (await sha256base64url(verifier)) !== code.challenge) {
      return oauthError("invalid_grant", "PKCE verification failed.");
    }
    return tokenResponse(secret, clientId, code.session);
  }

  if (grant === "refresh_token") {
    const stored = await open<{ client_id: string; token: string }>(
      secret,
      "refresh",
      form.get("refresh_token") ?? "",
    );
    if (!stored || stored.client_id !== clientId) {
      return oauthError("invalid_grant", "Unknown refresh token.");
    }
    const session = await supabaseRefresh(stored.token);
    if (!session) return oauthError("invalid_grant", "The session has ended. Connect again.");
    return tokenResponse(secret, clientId, session);
  }

  return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

type AuthorizeParams = {
  client_id?: string;
  redirect_uri?: string;
  response_type?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  state?: string;
  resource?: string;
};

async function checkAuthorize(secret: string, origin: string, p: AuthorizeParams) {
  const client = await loadClient(secret, p.client_id ?? "");
  if (!client) return { error: "This app is not registered with Lcinoly." };
  if (!redirectMatches(client.redirect_uris, p.redirect_uri ?? "")) {
    return { error: "The return address does not match the one this app registered." };
  }
  if (p.response_type !== "code" || !p.code_challenge || p.code_challenge_method !== "S256") {
    return { error: "This app sent an unsupported sign-in request (PKCE S256 is required)." };
  }
  if (p.resource && !p.resource.startsWith(origin)) {
    return { error: "This request is for a different server." };
  }
  const target = new URL(p.redirect_uri!);
  return {
    client,
    host: target.host || target.protocol.replace(":", ""),
  };
}

/** Lets the consent page check the request before asking anyone to sign in. */
async function describe(request: Request, secret: string): Promise<Response> {
  const url = new URL(request.url);
  const result = await checkAuthorize(secret, url.origin, Object.fromEntries(url.searchParams));
  if ("error" in result) return json({ error: result.error }, 400);
  return json({ client_name: result.client.name, redirect_host: result.host });
}

async function approve(request: Request, secret: string): Promise<Response> {
  const origin = new URL(request.url).origin;
  const sender = request.headers.get("origin");
  if (sender && sender !== origin) return json({ error: "Cross-site request refused." }, 403);
  const body = (await request.json().catch(() => null)) as {
    params?: AuthorizeParams;
    refresh_token?: string;
  } | null;
  const params = body?.params ?? {};
  const result = await checkAuthorize(secret, origin, params);
  if ("error" in result) return json({ error: result.error }, 400);
  const session = body?.refresh_token ? await supabaseRefresh(body.refresh_token) : null;
  if (!session) return json({ error: "Sign in again to continue." }, 401);
  const code: Code = {
    session,
    client_id: params.client_id!,
    redirect_uri: params.redirect_uri!,
    challenge: params.code_challenge!,
    exp: now() + CODE_TTL,
  };
  const redirect = new URL(params.redirect_uri!);
  redirect.searchParams.set("code", await seal(secret, "code", code));
  if (params.state) redirect.searchParams.set("state", params.state);
  redirect.searchParams.set("iss", origin);
  return json({ redirect: redirect.href });
}

export async function handleOAuth(request: Request, path: string): Promise<Response> {
  const { secret } = agentEnv();
  if (secret.length < 32) {
    return oauthError(
      "temporarily_unavailable",
      "Connecting apps is not set up yet: LCINOLY_OAUTH_SECRET is missing on the server.",
      503,
    );
  }
  if (request.method === "GET" && path === "/oauth/client") return describe(request, secret);
  if (request.method === "POST" && path === "/oauth/register") return register(request, secret);
  if (request.method === "POST" && path === "/oauth/token") return token(request, secret);
  if (request.method === "POST" && path === "/oauth/approve") return approve(request, secret);
  return json({ error: "not_found" }, 404);
}

export async function readAccess(request: Request): Promise<Access | null> {
  const { secret } = agentEnv();
  const header = request.headers.get("authorization") ?? "";
  if (secret.length < 32 || !/^bearer /i.test(header)) return null;
  const access = await open<Access>(secret, "access", header.slice(7).trim());
  return access && access.exp > now() ? access : null;
}
