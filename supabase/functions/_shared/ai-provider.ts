// Shared AI provider router (Bring Your Own API).
//
// Every AI-calling edge function goes through callAI(). It looks up a
// per-feature config in `ai_provider_configs` (readable only with the service
// role — there is no SELECT policy for any client role, mirroring the
// `platform_integrations` pattern). If an admin configured a custom
// OpenAI-compatible provider for that feature, we try it first; on ANY failure
// (missing config, HTTP error, timeout, malformed body) we transparently fall
// back to the Lovable AI Gateway so the feature keeps working. Only when both
// paths fail do we return null.
//
// IMAGE MODELS: callAIImage() intentionally always uses the Lovable AI Gateway.
// Custom OpenAI-compatible chat endpoints are not guaranteed to support image
// output modalities, and there is no portable way to detect that, so image
// generation is not routed through custom providers for now. The TEXT/reasoning
// parts of image features (prompt construction, theme JSON) DO go through
// callAI() with their feature key.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
export const DEFAULT_TEXT_MODEL = "google/gemini-2.5-flash";
export const DEFAULT_IMAGE_MODEL = "google/gemini-2.5-flash-image";

export type AiMessage = { role: "system" | "user" | "assistant"; content: string };

export type CallAiOptions = {
  temperature?: number;
  timeoutMs?: number;
  /** Model used for the Lovable Gateway path. Custom providers use their configured model. */
  model?: string;
};

type ProviderConfig = {
  provider: string;
  base_url: string | null;
  model: string | null;
  api_key: string | null;
};

async function loadConfig(featureKey: string): Promise<ProviderConfig | null> {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !service) return null;
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data, error } = await admin
      .from("ai_provider_configs")
      .select("provider, base_url, model, api_key")
      .eq("feature_key", featureKey)
      .maybeSingle();
    if (error || !data) return null;
    return data as ProviderConfig;
  } catch (err) {
    console.error(`[ai-provider:${featureKey}] config lookup failed:`, err);
    return null;
  }
}

async function postChat(
  endpoint: string,
  apiKey: string,
  payload: Record<string, unknown>,
  timeoutMs: number,
): Promise<string | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      console.error(`[ai-provider] non-OK ${resp.status} from ${endpoint}`);
      return null;
    }
    const json = await resp.json();
    const raw: string | undefined = json?.choices?.[0]?.message?.content;
    return typeof raw === "string" && raw.length > 0 ? raw : null;
  } catch (err) {
    console.error(`[ai-provider] request to ${endpoint} failed:`, err);
    return null;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Runs a chat completion for `featureKey`, preferring an admin-configured
 * custom provider and falling back to the Lovable AI Gateway.
 * Returns the raw assistant message content, or null if every path failed.
 */
export async function callAI(
  featureKey: string,
  messages: AiMessage[],
  options: CallAiOptions = {},
): Promise<string | null> {
  const timeoutMs = options.timeoutMs ?? 15000;
  const temperature = options.temperature;

  const cfg = await loadConfig(featureKey);
  if (cfg && cfg.provider === "custom" && cfg.base_url && cfg.api_key) {
    const base = cfg.base_url.replace(/\/+$/, "");
    const endpoint = /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
    const payload: Record<string, unknown> = {
      model: cfg.model || DEFAULT_TEXT_MODEL,
      messages,
    };
    if (typeof temperature === "number") payload.temperature = temperature;
    const out = await postChat(endpoint, cfg.api_key, payload, timeoutMs);
    if (out) {
      console.log(`[ai-provider:${featureKey}] served by custom provider`);
      return out;
    }
    console.warn(`[ai-provider:${featureKey}] custom provider failed — falling back to Lovable Gateway`);
  }

  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) {
    console.error(`[ai-provider:${featureKey}] no LOVABLE_API_KEY available`);
    return null;
  }
  const payload: Record<string, unknown> = {
    model: options.model || DEFAULT_TEXT_MODEL,
    messages,
  };
  if (typeof temperature === "number") payload.temperature = temperature;
  const out = await postChat(GATEWAY_URL, key, payload, timeoutMs);
  if (out) console.log(`[ai-provider:${featureKey}] served by lovable_gateway`);
  return out;
}

/** Strips markdown fences and parses JSON. Returns null when unparseable. */
export function parseJsonLoose<T = unknown>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim()) as T;
  } catch {
    return null;
  }
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Image generation. Always uses the Lovable AI Gateway — see the note at the
 * top of this file about custom providers and image modalities.
 */
export async function callAIImage(
  featureKey: string,
  prompt: string,
  timeoutMs = 25000,
): Promise<Uint8Array | null> {
  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) return null;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(GATEWAY_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: DEFAULT_IMAGE_MODEL,
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });
    if (!resp.ok) {
      console.error(`[ai-provider:${featureKey}] image non-OK:`, resp.status);
      return null;
    }
    const json = await resp.json();
    const msg = json?.choices?.[0]?.message;
    const images: unknown[] = Array.isArray(msg?.images) ? msg.images : [];
    for (const img of images) {
      const url = (img as { image_url?: { url?: string } })?.image_url?.url;
      if (typeof url === "string" && url.startsWith("data:image")) {
        const b64 = url.split(",", 2)[1] || "";
        if (b64) return b64ToBytes(b64);
      }
    }
    const b64 = json?.data?.[0]?.b64_json;
    if (typeof b64 === "string" && b64.length > 0) return b64ToBytes(b64);
    return null;
  } catch (err) {
    console.error(`[ai-provider:${featureKey}] image call failed:`, err);
    return null;
  } finally {
    clearTimeout(t);
  }
}
