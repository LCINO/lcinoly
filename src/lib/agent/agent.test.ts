// @vitest-environment node
import { describe, it, expect, beforeAll, vi } from "vitest";
import { handleAgentRequest } from "./handler";
import { seal, open, sha256base64url } from "./crypto";

const ORIGIN = "https://lcinoly.test";
const SECRET = "x".repeat(40);
const jwt = `h.${btoa(JSON.stringify({ sub: "user-1", email: "a@example.test" }))}.s`;

const call = async (path: string, init?: RequestInit) =>
  (await handleAgentRequest(new Request(ORIGIN + path, init)))!;

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  call(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

beforeAll(() => {
  process.env.LCINOLY_OAUTH_SECRET = SECRET;
  process.env.SUPABASE_URL = "https://db.test";
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) =>
    String(input instanceof Request ? input.url : input).includes("/auth/v1/token")
      ? Response.json({ access_token: jwt, refresh_token: "next", expires_in: 3600 })
      : Response.json([]),
  );
});

describe("sealed tokens", () => {
  it("cannot be read with another secret or used for another purpose", async () => {
    const token = await seal(SECRET, "access", { a: 1 });
    expect(await open(SECRET, "access", token)).toEqual({ a: 1 });
    expect(await open("y".repeat(40), "access", token)).toBeNull();
    expect(await open(SECRET, "refresh", "lcr_" + token.slice(4))).toBeNull();
  });
});

describe("agent endpoints", () => {
  it("leaves the web app's paths alone", async () => {
    expect(await handleAgentRequest(new Request(`${ORIGIN}/dashboard`))).toBeNull();
    expect(await handleAgentRequest(new Request(`${ORIGIN}/oauth/authorize`))).toBeNull();
  });

  it("tells an unauthenticated MCP client where to sign in", async () => {
    const res = await post("/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain(
      `${ORIGIN}/.well-known/oauth-protected-resource/mcp`,
    );
  });

  it("signs in with PKCE and then serves tools", async () => {
    const redirect_uri = "http://127.0.0.1:5000/callback";
    const { client_id } = await (
      await post("/oauth/register", { redirect_uris: [redirect_uri] })
    ).json();
    const params = {
      client_id,
      redirect_uri,
      response_type: "code",
      code_challenge: await sha256base64url("verifier"),
      code_challenge_method: "S256",
    };
    const approved = await (
      await post("/oauth/approve", { params, refresh_token: "browser-session" })
    ).json();
    const code = new URL(approved.redirect).searchParams.get("code")!;
    const exchange = (code_verifier: string) =>
      call("/oauth/token", {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id,
          redirect_uri,
          code,
          code_verifier,
        }).toString(),
      });
    expect((await exchange("wrong")).status).toBe(400);
    const tokens = await (await exchange("verifier")).json();

    const list = await post(
      "/mcp",
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { authorization: `Bearer ${tokens.access_token}` },
    );
    const names = (await list.json()).result.tools.map((t: { name: string }) => t.name);
    expect(names).toContain("create_link");
  });

  it("refuses unsafe or unregistered return addresses", async () => {
    expect((await post("/oauth/register", { redirect_uris: ["javascript:alert(1)"] })).status).toBe(
      400,
    );
    const { client_id } = await (
      await post("/oauth/register", { redirect_uris: ["https://app.test/cb"] })
    ).json();
    const res = await post("/oauth/approve", {
      params: {
        client_id,
        redirect_uri: "https://other.test/cb",
        response_type: "code",
        code_challenge: "c",
        code_challenge_method: "S256",
      },
      refresh_token: "browser-session",
    });
    expect(res.status).toBe(400);
  });
});
