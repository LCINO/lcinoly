// Paths this site answers itself, so they can never be short codes.
const RESERVED = new Set(["mcp", "api", "oauth", "cli", "guides", ".well-known"]);

export function isReservedCode(code: string): boolean {
  return RESERVED.has(code.toLowerCase());
}
