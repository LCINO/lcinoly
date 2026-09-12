// Server-side AI provider router (Bring Your Own API) for TanStack server
// functions. Mirrors supabase/functions/_shared/ai-provider.ts: it looks up a
// per-feature config in `ai_provider_configs` with the service role, tries the
// admin-configured custom OpenAI-compatible provider first, and transparently
// falls back to the Lovable AI Gateway on ANY failure so the feature keeps
// working. Returns null only when every path failed.

import { supabaseAdmin } from "@/integrations/supabase/client.server";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_TEXT_MODEL = "google/gemini-2.5-flash";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

type ProviderConfig = {
  provider: string;
  base_url: string | null;
  model: string | null;
  api_key: string | null;
};

async function loadConfig(featureKey: string): Promise<ProviderConfig | null> {
  try {
    const { data, error } = await (supabaseAdmin as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => {
            maybeSingle: () => Promise<{ data: ProviderConfig | null; error: unknown }>;
          };
        };
      };
    })
      .from("ai_provider_configs")
      .select("provider, base_url, model, api_key")
      .eq("feature_key", featureKey)
      .maybeSingle();
    if (error || !data) return null;
    return data;
  } catch (err) {
    console.error(`[ai-provider:${featureKey}] config lookup failed:`, err);
    return null;
  }
}

async function postChat(
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<string | null> {
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      console.error(`[ai-provider] non-OK ${resp.status} from ${endpoint}`);
      return null;
    }
    const json = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json?.choices?.[0]?.message?.content;
    return typeof raw === "string" && raw.length > 0 ? raw : null;
  } catch (err) {
    console.error(`[ai-provider] request to ${endpoint} failed:`, err);
    return null;
  }
}

export async function callAI(
  featureKey: string,
  messages: AiMessage[],
  options: { temperature?: number; model?: string } = {},
): Promise<string | null> {
  const cfg = await loadConfig(featureKey);
  if (cfg && cfg.provider === "custom" && cfg.base_url && cfg.api_key) {
    const base = cfg.base_url.replace(/\/+$/, "");
    const endpoint = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
    const payload: Record<string, unknown> = {
      model: cfg.model || DEFAULT_TEXT_MODEL,
      messages,
    };
    if (typeof options.temperature === "number") payload.temperature = options.temperature;
    const out = await postChat(endpoint, cfg.api_key, payload);
    if (out) {
      console.log(`[ai-provider:${featureKey}] served by custom provider`);
      return out;
    }
    console.warn(
      `[ai-provider:${featureKey}] custom provider failed — falling back to Lovable Gateway`,
    );
  }

  const key = process.env["LOVABLE_API_KEY"];
  if (!key) {
    console.error(`[ai-provider:${featureKey}] no LOVABLE_API_KEY available`);
    return null;
  }
  const payload: Record<string, unknown> = {
    model: options.model || DEFAULT_TEXT_MODEL,
    messages,
  };
  if (typeof options.temperature === "number") payload.temperature = options.temperature;
  const out = await postChat(GATEWAY_URL, key, payload);
  if (out) console.log(`[ai-provider:${featureKey}] served by lovable_gateway`);
  return out;
}
