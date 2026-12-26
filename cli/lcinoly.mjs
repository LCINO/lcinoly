#!/usr/bin/env node
// Lcinoly command line. No dependencies; needs Node 18+.
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";

const HELP = `Lcinoly command line

  lcinoly login                     Sign in through your browser
  lcinoly logout                    Forget the saved sign-in
  lcinoly whoami
  lcinoly create <url>              --alias --title --domain --tags a,b --password --expires
  lcinoly list                      --search --limit --offset
  lcinoly get <link>
  lcinoly update <link>             --url --title --tags --expires <date|never> --on --off
  lcinoly delete <link> --yes
  lcinoly stats <link>              --days
  lcinoly domains
  lcinoly bio
  lcinoly mcp                       Local (stdio) MCP server for agent apps

<link> is a short code, a short URL or a link id.
Add --json for machine-readable output.`;

const CONFIG_DIR = process.env.LCINOLY_CONFIG_DIR || join(homedir(), ".config", "lcinoly");
const CONFIG = join(CONFIG_DIR, "session.json");
const DEFAULT_URL = "https://lcinoly.lcino.com";

class Fail extends Error {}

async function loadSession() {
  try {
    return JSON.parse(await readFile(CONFIG, "utf8"));
  } catch {
    return null;
  }
}

async function saveSession(session) {
  await mkdir(CONFIG_DIR, { recursive: true, mode: 0o700 });
  const temp = `${CONFIG}.${process.pid}`;
  await writeFile(temp, JSON.stringify(session), { mode: 0o600 });
  await rename(temp, CONFIG);
}

async function tokenRequest(base, fields) {
  const res = await fetch(`${base}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Fail(body.error_description || `Sign-in failed (${res.status}).`);
  return body;
}

const toSession = (base, clientId, t) => ({
  base,
  client_id: clientId,
  access_token: t.access_token,
  refresh_token: t.refresh_token,
  expires_at: Date.now() + (t.expires_in - 60) * 1000,
});

async function accessToken(forceRefresh = false) {
  const session = await loadSession();
  if (!session) throw new Fail("Not signed in. Run: lcinoly login");
  if (!forceRefresh && Date.now() < session.expires_at) return session;
  const next = await tokenRequest(session.base, {
    grant_type: "refresh_token",
    client_id: session.client_id,
    refresh_token: session.refresh_token,
  }).catch((error) => {
    throw new Fail(`${error.message} Run: lcinoly login`);
  });
  const saved = toSession(session.base, session.client_id, next);
  await saveSession(saved);
  return saved;
}

/** fetch with the saved sign-in; refreshes once if the server says it expired. */
async function authed(path, init = {}) {
  let session = await accessToken();
  const send = () =>
    fetch(`${session.base}${path}`, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${session.access_token}` },
    });
  let res = await send();
  if (res.status === 401) {
    session = await accessToken(true);
    res = await send();
  }
  return res;
}

async function api(method, path, body) {
  const res = await authed(`/api/v1${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Fail(data.error || `Request failed (${res.status}).`);
  return data;
}

function openBrowser(url) {
  const [command, args] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
        : ["xdg-open", [url]];
  spawn(command, args, { stdio: "ignore", detached: true })
    .on("error", () => {})
    .unref();
}

async function login(base) {
  const verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(16).toString("base64url");
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const redirect = `http://127.0.0.1:${server.address().port}/callback`;
  try {
    const registration = await fetch(`${base}/oauth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_name: "Lcinoly CLI", redirect_uris: [redirect] }),
    });
    const client = await registration.json().catch(() => ({}));
    if (!registration.ok) {
      throw new Fail(client.error_description || `${base} is not ready for sign-in.`);
    }
    const url = `${base}/oauth/authorize?${new URLSearchParams({
      response_type: "code",
      client_id: client.client_id,
      redirect_uri: redirect,
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    })}`;
    const code = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Fail("Timed out waiting for sign-in.")), 600_000);
      server.on("request", (req, res) => {
        const got = new URL(req.url, redirect);
        if (got.pathname !== "/callback" || got.searchParams.get("state") !== state) {
          res.writeHead(404).end();
          return;
        }
        clearTimeout(timer);
        const ok = got.searchParams.has("code");
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(`<p>${ok ? "Signed in." : "Not connected."} You can close this tab.</p>`);
        if (ok) resolve(got.searchParams.get("code"));
        else reject(new Fail("Sign-in was cancelled."));
      });
    });
    console.error(`Open this address to sign in:\n\n${url}\n`);
    openBrowser(url);
    const tokens = await tokenRequest(base, {
      grant_type: "authorization_code",
      client_id: client.client_id,
      redirect_uri: redirect,
      code: await code,
      code_verifier: verifier,
    });
    await saveSession(toSession(base, client.client_id, tokens));
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

/** Passes JSON-RPC lines from stdin to the remote MCP server and back. */
async function bridge() {
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    try {
      const res = await authed("/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: line,
      });
      const text = await res.text();
      if (message.id === undefined) continue;
      const reply = JSON.parse(text);
      if (!reply.jsonrpc) throw new Fail(reply.error_description || reply.error);
      process.stdout.write(`${JSON.stringify(reply)}\n`);
    } catch (error) {
      if (message.id === undefined) continue;
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: error.message } })}\n`,
      );
    }
  }
}

const show = {
  link: (l) =>
    `${l.short_url}\n  → ${l.url}\n  ${l.clicks} clicks${l.active ? "" : " · paused"}${l.title ? ` · ${l.title}` : ""}`,
  list: (d) =>
    d.links.length
      ? `${d.links.map(show.link).join("\n\n")}\n\n${d.links.length} of ${d.total}`
      : "No links found.",
  stats: (s) => {
    const top = (title, rows) =>
      rows.length ? `\n${title}\n${rows.map((r) => `  ${r.label}: ${r.clicks}`).join("\n")}` : "";
    return `${s.link.short_url}\nLast ${s.period_days} days: ${s.clicks} clicks, ${s.unique_visitors} unique${top("Countries", s.countries)}${top("Devices", s.devices)}${top("Referrers", s.referrers)}`;
  },
};

export async function run(argv) {
  const { values: o, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: Object.fromEntries([
      ...[
        "alias",
        "title",
        "domain",
        "tags",
        "password",
        "expires",
        "search",
        "limit",
        "offset",
        "url",
        "days",
      ].map((name) => [name, { type: "string" }]),
      ...["json", "yes", "on", "off", "help"].map((name) => [name, { type: "boolean" }]),
    ]),
  });
  const [command, target] = positionals;
  const print = (data, format) =>
    console.log(o.json || !format ? JSON.stringify(data, null, 2) : format(data));
  const need = (what) => {
    if (!target) throw new Fail(`Missing ${what}. See: lcinoly --help`);
    return encodeURIComponent(target);
  };
  const query = (names) => {
    const q = new URLSearchParams(names.filter((n) => o[n]).map((n) => [n, o[n]])).toString();
    return q ? `?${q}` : "";
  };
  const tags = () =>
    o.tags
      ?.split(",")
      .map((t) => t.trim())
      .filter(Boolean);

  if (!command || o.help || command === "help") return console.log(HELP);

  switch (command) {
    case "login": {
      await login((process.env.LCINOLY_URL || DEFAULT_URL).replace(/\/+$/, ""));
      const me = await api("GET", "/me");
      return console.log(`Signed in as ${me.email}`);
    }
    case "logout":
      await rm(CONFIG, { force: true });
      return console.log("Signed out.");
    case "whoami":
      return print(await api("GET", "/me"), (d) => `${d.email} (${d.default_domain})`);
    case "create": {
      need("the URL to shorten");
      const link = await api("POST", "/links", {
        url: target,
        alias: o.alias,
        title: o.title,
        domain: o.domain,
        tags: tags(),
        password: o.password,
        expires_at: o.expires,
      });
      return print(link, show.link);
    }
    case "list":
      return print(await api("GET", `/links${query(["search", "limit", "offset"])}`), show.list);
    case "get":
      return print(await api("GET", `/links/${need("a link")}`), show.link);
    case "update": {
      const link = await api("PATCH", `/links/${need("a link")}`, {
        url: o.url,
        title: o.title,
        tags: tags(),
        expires_at: o.expires === "never" ? null : o.expires,
        active: o.off ? false : o.on ? true : undefined,
      });
      return print(link, show.link);
    }
    case "delete": {
      const path = `/links/${need("a link")}`;
      if (!o.yes) throw new Fail("Deleting cannot be undone. Add --yes to confirm.");
      return print(await api("DELETE", path), (d) => `Deleted ${d.code} → ${d.url}`);
    }
    case "stats":
      return print(
        await api("GET", `/links/${need("a link")}/stats${query(["days"])}`),
        show.stats,
      );
    case "domains":
      return print(await api("GET", "/domains"));
    case "bio":
      return print(await api("GET", "/bio-pages"));
    case "mcp":
      return bridge();
    default:
      throw new Fail(`Unknown command "${command}". See: lcinoly --help`);
  }
}

run(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Fail ? error.message : `Error: ${error.message}`);
  process.exitCode = 1;
});
