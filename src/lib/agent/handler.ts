// Entry point for everything agents talk to. Returns null for every other
// request, which then goes to the web app as before.
import { json } from "./env";
import { handleMcp } from "./mcp";
import { handleOAuth, metadata, resourceMetadata } from "./oauth";
import { handleRest } from "./rest";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "access-control-allow-headers":
    "authorization, content-type, accept, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id",
  "access-control-expose-headers": "www-authenticate",
  "access-control-max-age": "86400",
};

/** The consent endpoints are for this site's own page only. */
const SAME_ORIGIN = new Set(["/oauth/approve", "/oauth/client"]);

export async function handleAgentRequest(request: Request): Promise<Response | null> {
  const { origin, pathname } = new URL(request.url);
  const path = pathname.replace(/\/+$/, "") || "/";

  const isMetadata =
    path.startsWith("/.well-known/oauth-") || path === "/.well-known/openid-configuration";
  const isOAuth = ["/oauth/register", "/oauth/token", "/oauth/approve", "/oauth/client"].includes(
    path,
  );
  const isApi = path.startsWith("/api/v1/");
  const isMcp = path === "/mcp";
  if (!isMetadata && !isOAuth && !isApi && !isMcp) return null;

  const cors: Record<string, string> = SAME_ORIGIN.has(path) ? {} : CORS;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

  let response: Response;
  if (path.startsWith("/.well-known/oauth-protected-resource")) {
    response = json(resourceMetadata(origin));
  } else if (path === "/.well-known/oauth-authorization-server") {
    response = json(metadata(origin));
  } else if (isMetadata) {
    response = json({ error: "not_found" }, 404);
  } else if (isOAuth) {
    response = await handleOAuth(request, path);
  } else if (isApi) {
    response = await handleRest(request);
  } else {
    response = await handleMcp(request);
  }
  for (const [name, value] of Object.entries(cors)) response.headers.set(name, value);
  return response;
}
