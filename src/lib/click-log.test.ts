// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import countries from "i18n-iso-countries";
// @ts-expect-error plain JavaScript Worker without types
import router from "../../scripts/domain-router-worker.js";
import { countryName, handleClickRequest, isAutomated, visitorOf } from "./click-log";

const PHONE =
  "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
let logged: Record<string, unknown>[] = [];

/** Runs the real endpoint for /api/click and records what reaches the database. */
beforeEach(() => {
  logged = [];
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.endsWith("/api/click")) return handleClickRequest(new Request(url, init));
    if (url.startsWith("https://ipwho.is/")) {
      return Response.json({ success: true, country_code: "IN", city: "Kolkata" });
    }
    const name = url.split("/").pop();
    if (name === "log_click") {
      logged.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 204 });
    }
    if (name === "get_domain_id_by_hostname") return Response.json("dom-1");
    if (name === "get_link_for_redirect") {
      return Response.json([{ original_url: "https://dest.test/", redirect_type: "302" }]);
    }
    return Response.json([]);
  });
});

async function visitRouter(headers: Record<string, string>, cf: object) {
  const request = Object.assign(new Request("https://brand.test/go", { headers }), { cf });
  const work: Promise<unknown>[] = [];
  const res = await router.fetch(request, {}, { waitUntil: (p: Promise<unknown>) => work.push(p) });
  await Promise.all(work);
  return res;
}

const post = (body: object) =>
  handleClickRequest(
    new Request("https://app.test/api/click", { method: "POST", body: JSON.stringify(body) }),
  );

describe("server click logging", () => {
  it("records the visitor's place through the domain router, not the Worker's", async () => {
    await visitRouter(
      {
        "user-agent": PHONE,
        "accept-language": "bn-BD,bn;q=0.9",
        referer: "https://www.facebook.com/",
        "cf-connecting-ip": "103.4.145.1",
      },
      { country: "BD", city: "Dhaka" },
    );
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({
      _short_code: "go",
      _referrer: "https://www.facebook.com/",
      p_domain_id: "dom-1",
      p_country: "Bangladesh",
      p_city: "Dhaka",
      p_language: "bn",
      p_device_type: "Mobile",
      p_browser: "Chrome",
      p_os: "Android",
    });
    expect(logged[0]._ip_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(logged[0])).not.toContain("103.4.145.1");
  });

  it("redirects link previews without counting them", async () => {
    const res = await visitRouter(
      { "user-agent": "facebookexternalhit/1.1" },
      { country: "US", city: "Washington" },
    );
    expect(res.status).toBe(302);
    expect(logged).toHaveLength(0);
  });

  it("looks the place up from the IP when the caller does not know it", async () => {
    await post({ short_code: "go", user_agent: PHONE, ip: "103.4.145.1" });
    expect(logged[0]).toMatchObject({ p_country: "India", p_city: "Kolkata" });
  });

  it("does not mix a looked-up city with a different country", async () => {
    await post({ short_code: "go", user_agent: PHONE, ip: "103.4.145.1", country: "PK" });
    expect(logged[0]).toMatchObject({ p_country: "Pakistan", p_city: null });
  });

  it("reads Cloudflare's place for requests to the app itself", () => {
    const request = Object.assign(new Request("https://app.test/go"), {
      cf: { country: "PK", city: "Lahore" },
    });
    expect(visitorOf(request)).toMatchObject({ country: "PK", city: "Lahore" });
  });
});

describe("countryName", () => {
  it("uses names the dashboard can match to a flag", () => {
    expect(countryName("US")).toBe("United States");
    expect(countryName("bd")).toBe("Bangladesh");
    expect(countryName("XX")).toBeNull();
    expect(countryName("T1")).toBeNull();
    for (const iso of Object.keys(countries.getAlpha2Codes())) {
      expect(countries.getAlpha2Code(countryName(iso)!, "en")).toBe(iso);
    }
  });
});

describe("isAutomated", () => {
  it("tells crawlers from people", () => {
    for (const ua of ["", "Twitterbot/1.0", "curl/8.4", "meta-externalagent/1.1"]) {
      expect(isAutomated(ua)).toBe(true);
    }
    const facebookApp = `${PHONE} [FB_IAB/FB4A;FBAV/500.0;]`;
    const cubot = PHONE.replace("SM-A155F", "CUBOT NOTE 30");
    for (const ua of [PHONE, facebookApp, cubot]) expect(isAutomated(ua)).toBe(false);
  });
});
