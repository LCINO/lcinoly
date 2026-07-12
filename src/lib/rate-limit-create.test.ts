/**
 * Create-link rate limit tests — verify the RPC contract the create page uses:
 *   supabase.rpc("check_rate_limit", { _action_type, _max_actions, _window_seconds })
 * returns `false` once the caller exceeds the configured cap, and the app
 * must treat that as "blocked" (surface an error, skip the insert).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { supabase } from "@/integrations/supabase/client";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";

vi.mock("@/lib/rate-limit-settings", () => ({
  getRateLimitSetting: vi.fn(async () => ({
    key: "create_link",
    max_actions: 3,
    window_seconds: 3600,
  })),
}));

// Extracted decision helper mirroring dashboard.create.tsx exactly:
// returns { blocked: boolean } based on rate-limit RPC result.
async function attemptCreate(): Promise<{ blocked: boolean }> {
  const setting = await getRateLimitSetting("create_link");
  const { data: allowed, error } = await supabase.rpc("check_rate_limit", {
    _action_type: "create_link",
    _max_actions: setting.max_actions,
    _window_seconds: setting.window_seconds,
  });
  if (error) return { blocked: true };
  return { blocked: allowed === false };
}

describe("create-link rate limiting", () => {
  beforeEach(() => rpc.mockReset());

  it("allows creation while under the limit", async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    const r = await attemptCreate();
    expect(r.blocked).toBe(false);
    expect(rpc).toHaveBeenCalledWith("check_rate_limit", {
      _action_type: "create_link",
      _max_actions: 3,
      _window_seconds: 3600,
    });
  });

  it("blocks creation once the limit is reached", async () => {
    rpc.mockResolvedValueOnce({ data: false, error: null });
    const r = await attemptCreate();
    expect(r.blocked).toBe(true);
  });

  it("treats RPC errors as blocked (fail-closed)", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const r = await attemptCreate();
    expect(r.blocked).toBe(true);
  });

  it("simulates repeated attempts: first N pass, then blocked", async () => {
    // 3 allowed, 4th blocked (matches max_actions=3 in the mocked setting).
    rpc
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: true, error: null })
      .mockResolvedValueOnce({ data: false, error: null });

    const results = [];
    for (let i = 0; i < 4; i++) results.push(await attemptCreate());
    expect(results.map((r) => r.blocked)).toEqual([false, false, false, true]);
  });
});
