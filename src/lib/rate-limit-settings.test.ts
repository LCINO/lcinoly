import { describe, it, expect, vi, beforeEach } from "vitest";

const maybeSingle = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle }),
      }),
    }),
  },
}));

import { getRateLimitSetting } from "@/lib/rate-limit-settings";

describe("getRateLimitSetting", () => {
  beforeEach(() => maybeSingle.mockReset());

  it("returns admin-configured values when present", async () => {
    maybeSingle.mockResolvedValueOnce({
      data: { key: "create_link", max_actions: 5, window_seconds: 60 },
      error: null,
    });
    const s = await getRateLimitSetting("create_link");
    expect(s).toEqual({ key: "create_link", max_actions: 5, window_seconds: 60 });
  });

  it("falls back to hard-coded defaults on error", async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const s = await getRateLimitSetting("redirect");
    expect(s).toEqual({ key: "redirect", max_actions: 60, window_seconds: 60 });
  });

  it("falls back to defaults when row missing", async () => {
    maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const s = await getRateLimitSetting("create_link");
    expect(s.max_actions).toBe(20);
    expect(s.window_seconds).toBe(3600);
  });
});
