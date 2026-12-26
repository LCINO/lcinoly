// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
// @ts-expect-error plain JavaScript Worker without types
import router from "../../scripts/domain-router-worker.js";
import { viaHost } from "./via-host";
import { checkWebsiteDomain } from "./website-domain";

const link = { original_url: "https://dest.test/x", redirect_type: "302" };
let links: Record<string, object> = {};
let calls: string[] = [];
let broken = false;

beforeEach(() => {
  links = {};
  calls = [];
  broken = false;
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.includes("supabase.co")) return new Response("website");
    if (broken) throw new Error("down");
    const name = url.split("/").pop()!;
    const args = JSON.parse(String(init?.body));
    calls.push(name);
    if (name === "get_domain_id_by_hostname") {
      return Response.json(args._host === "vidmah.test" ? "dom-1" : null);
    }
    if (name === "get_link_for_redirect") {
      const row = links[`${args.p_domain_id ?? "default"}/${args.p_short_code}`];
      return Response.json(row ? [row] : []);
    }
    if (name === "get_bio_page") return Response.json(args._username === "me" ? [{}] : []);
    return Response.json({});
  });
});

const visit = async (url: string) => {
  const res: Response = await router.fetch(new Request(url), {}, { waitUntil: () => {} });
  return { status: res.status, location: res.headers.get("location"), body: await res.text() };
};

describe("domain router", () => {
  it("redirects a link of that domain", async () => {
    links["dom-1/go"] = { ...link, utm_source: "yt" };
    expect(await visit("https://www.vidmah.test/go")).toMatchObject({
      status: 302,
      location: "https://dest.test/x?utm_source=yt",
    });
  });

  it("leaves the website alone for everything else", async () => {
    links["dom-1/go"] = link;
    for (const path of ["/", "/about", "/a/go", "/robots.txt", "/_next"]) {
      expect((await visit(`https://vidmah.test${path}`)).body).toBe("website");
    }
    // A domain Lcinoly does not know never shows another domain's links.
    links["default/go"] = link;
    expect((await visit("https://other.test/go")).body).toBe("website");
  });

  it("uses default-domain links on lcino.com", async () => {
    links["default/go"] = link;
    expect((await visit("https://lcino.com/go")).status).toBe(302);
  });

  it("sends protected links and bio pages to the app with the domain", async () => {
    links["dom-1/secret"] = { has_password: true, original_url: null };
    expect((await visit("https://vidmah.test/secret?a=1")).location).toBe(
      "https://lcinoly.lcino.com/secret?a=1&via=vidmah.test",
    );
    expect((await visit("https://vidmah.test/me")).location).toBe(
      "https://lcinoly.lcino.com/me?via=vidmah.test",
    );
  });

  it("shows the website when the database is unreachable", async () => {
    broken = true;
    expect((await visit("https://lcino.com/go")).body).toBe("website");
  });
});

describe("viaHost", () => {
  it("is honoured only on the app's own host", () => {
    expect(viaHost("lcinoly.lcino.com", "?via=vidmah.com")).toBe("vidmah.com");
    expect(viaHost("vidmah.com", "?via=evil.com")).toBe("vidmah.com");
    expect(viaHost("lcinoly.lcino.com", "")).toBe("lcinoly.lcino.com");
  });
});

describe("website domain check", () => {
  const fetcher = (txt: string, health: Response) =>
    (async (input: RequestInfo | URL) =>
      String(input).includes("dns-query")
        ? Response.json({ Answer: [{ data: `"${txt}"` }] })
        : health) as typeof fetch;

  it("needs both the TXT record and a connected site", async () => {
    const good = () => Response.json({ lcinoly: "wordpress" });
    expect(
      await checkWebsiteDomain("a.test", "id1", fetcher("lcinoly-verify=id1", good())),
    ).toEqual({ dns: true, connected: true });
    expect(
      await checkWebsiteDomain("a.test", "id1", fetcher("lcinoly-verify=other", good())),
    ).toEqual({ dns: false, connected: true });
    const page = new Response("<html>a normal website</html>");
    expect(await checkWebsiteDomain("a.test", "id1", fetcher("lcinoly-verify=id1", page))).toEqual({
      dns: true,
      connected: false,
    });
  });
});
