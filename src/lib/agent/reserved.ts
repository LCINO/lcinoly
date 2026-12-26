// Paths the server answers itself, so they can never be short codes.
const RESERVED = new Set(["mcp", "api", "oauth", "cli", ".well-known"]);

export function isReservedCode(code: string): boolean {
  return RESERVED.has(code.toLowerCase());
}
