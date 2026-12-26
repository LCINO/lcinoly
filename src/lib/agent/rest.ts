// REST API under /api/v1, for scripts and the CLI.
import { json } from "./env";
import { readAccess } from "./oauth";
import { contextFor, OperationError, runOperation } from "./operations";

type Route = { operation: string; args: Record<string, unknown>; status?: number };

function route(
  method: string,
  parts: string[],
  query: URLSearchParams,
  body: object,
): Route | null {
  const [resource, id, sub] = parts;
  const q = Object.fromEntries(query);
  if (resource === "me" && method === "GET" && !id) return { operation: "whoami", args: {} };
  if (resource === "domains" && method === "GET" && !id) {
    return { operation: "list_domains", args: {} };
  }
  if (resource === "bio-pages" && method === "GET" && !id) {
    return { operation: "list_bio_pages", args: {} };
  }
  if (resource !== "links" || parts.length > 3) return null;
  if (!id) {
    if (method === "GET") return { operation: "list_links", args: q };
    if (method === "POST") return { operation: "create_link", args: { ...body }, status: 201 };
    return null;
  }
  const link = decodeURIComponent(id);
  if (sub === "stats" && method === "GET") {
    return { operation: "get_link_stats", args: { ...q, link } };
  }
  if (sub) return null;
  if (method === "GET") return { operation: "get_link", args: { link } };
  if (method === "PATCH") return { operation: "update_link", args: { ...body, link } };
  if (method === "DELETE") return { operation: "delete_link", args: { link } };
  return null;
}

export async function handleRest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const user = await readAccess(request);
  if (!user) {
    return json({ error: "Sign in required. Send a Bearer access token." }, 401, {
      "www-authenticate": `Bearer resource_metadata="${url.origin}/.well-known/oauth-protected-resource"`,
    });
  }
  const parts = url.pathname.slice("/api/v1/".length).split("/").filter(Boolean);
  let body: object = {};
  if (request.method === "POST" || request.method === "PATCH") {
    const parsed = await request.json().catch(() => null);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "Send a JSON object." }, 400);
    }
    body = parsed;
  }
  try {
    const found = route(request.method, parts, url.searchParams, body);
    if (!found) return json({ error: "Not found." }, 404);
    const result = await runOperation(contextFor(user, url.origin), found.operation, found.args);
    return json(result, found.status ?? 200);
  } catch (error) {
    if (error instanceof OperationError) return json({ error: error.message }, error.status);
    console.error("[api] request failed", error);
    return json({ error: "Something went wrong." }, 500);
  }
}
