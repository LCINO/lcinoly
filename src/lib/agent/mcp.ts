// Remote MCP server (Streamable HTTP, stateless). Answers both the 2026-07-28
// protocol and the earlier initialize-based versions most apps still speak.
import { json } from "./env";
import { readAccess } from "./oauth";
import { contextFor, OperationError, operations, runOperation } from "./operations";

const MODERN = "2026-07-28";
const LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SERVER = { name: "lcinoly", title: "Lcinoly", version: "1.0.0" };
const INSTRUCTIONS =
  "Lcinoly manages short links, their analytics and bio pages. Ask before deleting a link.";

type Message = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  // JSON-RPC params differ per method; each use narrows them.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params?: Record<string, any>;
};

const toolList = () =>
  operations.map((op) => ({
    name: op.name,
    title: op.title,
    description: op.description,
    inputSchema: op.schema,
    annotations: {
      title: op.title,
      readOnlyHint: Boolean(op.readOnly),
      destructiveHint: Boolean(op.destructive),
      openWorldHint: false,
    },
  }));

export async function handleMcp(request: Request): Promise<Response> {
  const origin = new URL(request.url).origin;
  const user = await readAccess(request);
  if (!user) {
    return json({ error: "unauthorized" }, 401, {
      "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp", scope="links"`,
    });
  }
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers: { allow: "POST" } });

  const message = (await request.json().catch(() => null)) as Message | null;
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  if (message.id === undefined || message.id === null || !message.method) {
    return new Response(null, { status: 202 });
  }

  const meta = message.params?._meta as Record<string, unknown> | undefined;
  const version = meta?.["io.modelcontextprotocol/protocolVersion"] as string | undefined;
  const modern = version !== undefined;
  const reply = (result: Record<string, unknown>) =>
    json({
      jsonrpc: "2.0",
      id: message.id,
      result: modern
        ? {
            resultType: "complete",
            ...result,
            _meta: { "io.modelcontextprotocol/serverInfo": SERVER },
          }
        : result,
    });
  const fail = (code: number, text: string, status = 200, data?: unknown) =>
    json({ jsonrpc: "2.0", id: message.id, error: { code, message: text, data } }, status);

  if (modern && version !== MODERN) {
    return fail(-32022, "Unsupported protocol version", 400, {
      supported: [MODERN],
      requested: version,
    });
  }

  switch (message.method) {
    case "initialize": {
      const asked = message.params?.protocolVersion as string;
      return reply({
        protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0],
        capabilities: { tools: {} },
        serverInfo: SERVER,
        instructions: INSTRUCTIONS,
      });
    }
    case "server/discover":
      return reply({
        supportedVersions: [MODERN, ...LEGACY],
        capabilities: { tools: {} },
        instructions: INSTRUCTIONS,
        ttlMs: 3_600_000,
        cacheScope: "public",
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply(
        modern
          ? { tools: toolList(), ttlMs: 3_600_000, cacheScope: "public" }
          : { tools: toolList() },
      );
    case "tools/call": {
      const name = message.params?.name as string;
      if (!operations.some((o) => o.name === name)) return fail(-32602, `Unknown tool: ${name}`);
      try {
        const result = await runOperation(
          contextFor(user, origin),
          name,
          message.params?.arguments,
        );
        return reply({
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          structuredContent: result as Record<string, unknown>,
        });
      } catch (error) {
        if (!(error instanceof OperationError)) console.error("[mcp] tool failed", name, error);
        const text = error instanceof OperationError ? error.message : "Something went wrong.";
        return reply({ content: [{ type: "text", text }], isError: true });
      }
    }
    default:
      return fail(-32601, "Method not found", modern ? 404 : 200);
  }
}
