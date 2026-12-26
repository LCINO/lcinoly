// Server settings for the agent API. The Supabase URL and publishable key are
// public, so they fall back to the values inlined at build time.
export function agentEnv() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL) as string,
    supabaseKey: (process.env.SUPABASE_PUBLISHABLE_KEY ||
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) as string,
    secret: process.env.LCINOLY_OAUTH_SECRET ?? "",
  };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
      ...headers,
    },
  });
}
