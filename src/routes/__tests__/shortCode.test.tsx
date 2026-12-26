/**
 * Redirect flow tests — verify the /$shortCode component shows:
 *  - "Too many redirects" when the rate-limit RPC blocks the request
 *  - "This link doesn't exist" when the link is not found
 *  - triggers window.location.replace on the happy path (no rate limit)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";

const rpc = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    functions: {
      invoke: vi.fn(async () => ({ data: { live: true }, error: null })),
    },
  },
}));

vi.mock("@/lib/rate-limit-settings", () => ({
  getRateLimitSetting: vi.fn(async () => ({
    key: "redirect",
    max_actions: 60,
    window_seconds: 60,
  })),
}));

// Stub the router primitives the component uses.
const params = { shortCode: "abc123" };
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: { component: React.FC }) => ({
    useParams: () => params,
    useLoaderData: () => null,
    options: opts,
    component: opts.component,
  }),
  Link: ({ children, ...rest }: React.PropsWithChildren<Record<string, unknown>>) =>
    React.createElement("a", rest, children),
}));

// Import AFTER mocks so the route module picks them up.
import { Route } from "@/routes/$shortCode";

function renderComponent() {
  const Component = (Route as unknown as { component: React.FC }).component;
  return render(<Component />);
}

describe("$shortCode redirect flow", () => {
  beforeEach(() => {
    rpc.mockReset();
    // jsdom doesn't allow assigning to window.location directly in every version;
    // spy on replace instead.
    Object.defineProperty(window, "location", {
      value: { replace: vi.fn(), href: "http://localhost/" },
      writable: true,
    });
    // Provide a stable clientKey so ipHash is computed.
    window.localStorage.setItem("lcinoly_cid", "test-client-key");
  });

  it("shows the rate-limited screen when the redirect limit blocks the request", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "get_link_for_redirect") {
        return Promise.resolve({
          data: [{ original_url: "https://example.com", is_active: true, expires_at: null }],
          error: null,
        });
      }
      if (fn === "check_redirect_rate_limit") {
        return Promise.resolve({ data: false, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderComponent();
    expect(await screen.findByText(/too many redirects/i)).toBeInTheDocument();
    expect(window.location.replace).not.toHaveBeenCalled();
  });

  it("shows not-found when the short code doesn't resolve", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "get_link_for_redirect") {
        return Promise.resolve({ data: [], error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderComponent();
    expect(
      await screen.findByText(/this link doesn't exist or has expired/i),
    ).toBeInTheDocument();
  });

  it("redirects to the destination when the rate limit allows the click", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "get_link_for_redirect") {
        return Promise.resolve({
          data: [{ original_url: "https://example.com/x", is_active: true, expires_at: null }],
          error: null,
        });
      }
      if (fn === "check_redirect_rate_limit") {
        return Promise.resolve({ data: true, error: null });
      }
      if (fn === "log_click") {
        return Promise.resolve({ data: null, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    });

    renderComponent();
    await waitFor(() =>
      expect(window.location.replace).toHaveBeenCalledWith("https://example.com/x"),
    );
  });
});
