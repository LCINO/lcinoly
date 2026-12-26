// What a connected app can do. MCP tools and the REST API both call these, so
// the two can never drift apart.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { checkUrlSafety, faviconUrlFor } from "@/lib/url-safety";
import { validateAlias } from "@/lib/short-code";
import { agentEnv } from "./env";
import type { Access } from "./oauth";

export class OperationError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

type Context = { db: SupabaseClient; user: Access; origin: string };

export function contextFor(user: Access, origin: string): Context {
  const { supabaseUrl, supabaseKey } = agentEnv();
  const db = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${user.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { db, user, origin };
}

type LinkRow = {
  id: string;
  short_code: string;
  original_url: string;
  title: string | null;
  tags: string[] | null;
  is_active: boolean;
  click_count: number;
  created_at: string;
  expires_at: string | null;
  starts_at: string | null;
  password_hash: string | null;
  domain_id: string | null;
};

const LINK_COLUMNS =
  "id, short_code, original_url, title, tags, is_active, click_count, created_at, expires_at, starts_at, password_hash, domain_id";

type Domain = { id: string; domain: string; verification_status: string; is_primary: boolean };

async function fetchDomains({ db, user }: Context): Promise<Domain[]> {
  const { data, error } = await db
    .from("custom_domains")
    .select("id, domain, verification_status, is_primary")
    .eq("user_id", user.sub);
  if (error) throw new OperationError(error.message);
  return (data ?? []) as Domain[];
}

async function defaultDomain({ db, origin }: Context): Promise<string> {
  const { data } = await db
    .from("app_settings")
    .select("value_text")
    .eq("key", "default_short_domain")
    .maybeSingle();
  return (data?.value_text as string | undefined)?.trim() || new URL(origin).host;
}

async function presenter(ctx: Context) {
  const [domains, fallback] = await Promise.all([fetchDomains(ctx), defaultDomain(ctx)]);
  const names = new Map(domains.map((d) => [d.id, d.domain]));
  return (row: LinkRow) => ({
    id: row.id,
    short_url: `https://${(row.domain_id && names.get(row.domain_id)) || fallback}/${row.short_code}`,
    code: row.short_code,
    url: row.original_url,
    title: row.title,
    tags: row.tags ?? [],
    active: row.is_active,
    clicks: row.click_count,
    password_protected: Boolean(row.password_hash),
    created_at: row.created_at,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
  });
}

async function domainIdFor(ctx: Context, name: string): Promise<string | null> {
  const wanted = name.trim().toLowerCase();
  const domains = await fetchDomains(ctx);
  const match = domains.find((d) => d.domain.toLowerCase() === wanted);
  if (!match) {
    if (wanted === (await defaultDomain(ctx)).toLowerCase()) return null;
    throw new OperationError(`"${name}" is not one of your domains. See list_domains.`);
  }
  if (match.verification_status !== "verified") {
    throw new OperationError(`"${match.domain}" is not verified yet.`);
  }
  return match.id;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accepts a link id, a short code, or a full short URL. */
async function findLink(ctx: Context, reference: string): Promise<LinkRow> {
  let code = reference.trim();
  let host: string | null = null;
  if (code.includes("/")) {
    try {
      const url = new URL(code.includes("://") ? code : `https://${code}`);
      host = url.hostname;
      code = decodeURIComponent(url.pathname.replace(/^\/+|\/+$/g, ""));
    } catch {
      throw new OperationError("That is not a valid short link.");
    }
  }
  const query = ctx.db.from("links").select(LINK_COLUMNS).eq("user_id", ctx.user.sub);
  const { data, error } = await (UUID.test(code)
    ? query.eq("id", code)
    : query.eq("short_code", code.normalize("NFC")));
  if (error) throw new OperationError(error.message);
  let rows = (data ?? []) as LinkRow[];
  if (rows.length > 1 && host) {
    const domains = await fetchDomains(ctx);
    const id = domains.find((d) => d.domain.toLowerCase() === host.toLowerCase())?.id ?? null;
    rows = rows.filter((r) => r.domain_id === id);
  }
  if (rows.length === 0) throw new OperationError(`No link of yours matches "${reference}".`, 404);
  if (rows.length > 1) {
    throw new OperationError(
      `"${reference}" exists on several domains. Use the full short URL or the link id.`,
      409,
    );
  }
  return rows[0];
}

const webUrl = z
  .string()
  .trim()
  .max(2048)
  .url("Enter a full URL, including https://")
  .refine((v) => /^https?:\/\//i.test(v), "Only http and https URLs are allowed.");

const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Use an ISO 8601 date, e.g. 2027-01-31T18:00:00Z");

async function assertSafe(ctx: Context, url: string) {
  const local = checkUrlSafety(url);
  if (!local.safe) throw new OperationError(local.reason);
  // Google Safe Browsing. As in the dashboard, a service outage does not block.
  const { data, error } = await ctx.db.functions.invoke("check-url-safety", { body: { url } });
  if (!error && data && data.safe === false) {
    throw new OperationError("This URL was flagged as unsafe and cannot be shortened.");
  }
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length = 6): string {
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join("");
}

async function takeRateLimit({ db }: Context) {
  const { data: setting } = await db
    .from("rate_limit_settings")
    .select("max_actions, window_seconds")
    .eq("key", "create_link")
    .maybeSingle();
  const { data: allowed, error } = await db.rpc("check_rate_limit", {
    _action_type: "create_link",
    _max_actions: setting?.max_actions ?? 20,
    _window_seconds: setting?.window_seconds ?? 3600,
  });
  if (error) throw new OperationError("Could not check the rate limit. Try again.", 503);
  if (allowed === false) {
    throw new OperationError("Too many links created recently. Try again later.", 429);
  }
}

async function codeIsFree({ db }: Context, code: string, domainId: string | null) {
  const { data, error } = await db.rpc("is_short_code_available", {
    _code: code,
    _domain_id: domainId ?? undefined,
  });
  if (error) throw new OperationError("Could not check whether that alias is free.", 503);
  return data !== false;
}

export type Operation = {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject<z.ZodRawShape>;
  schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
  readOnly?: boolean;
  destructive?: boolean;
  // Validated by `input` before `run` is called.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run: (ctx: Context, args: any) => Promise<unknown>;
};

const str = (description: string) => ({ type: "string", description });
const linkRef = str("Short code, full short URL, or link id");

export const operations: Operation[] = [
  {
    name: "whoami",
    title: "Current account",
    description: "Show which Lcinoly account is connected and its default short domain.",
    input: z.object({}),
    schema: { type: "object", properties: {} },
    readOnly: true,
    run: async (ctx) => ({ email: ctx.user.email, default_domain: await defaultDomain(ctx) }),
  },
  {
    name: "create_link",
    title: "Create short link",
    description: "Shorten a URL. Optionally choose an alias, domain, password or expiry.",
    input: z.object({
      url: webUrl,
      alias: z.string().optional(),
      title: z.string().max(200).optional(),
      domain: z.string().optional(),
      tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      password: z.string().min(4).max(200).optional(),
      expires_at: isoDate.optional(),
    }),
    schema: {
      type: "object",
      properties: {
        url: str("Destination URL, including https://"),
        alias: str("Custom back-half, e.g. 'wise'. Random if omitted."),
        title: str("Label shown in the dashboard"),
        domain: str("One of your verified domains. Default domain if omitted."),
        tags: { type: "array", items: { type: "string" } },
        password: str("Require this password to open the link (4+ characters)"),
        expires_at: str("ISO 8601 time when the link stops working"),
      },
      required: ["url"],
    },
    run: async (ctx, a) => {
      if (a.expires_at && Date.parse(a.expires_at) <= Date.now()) {
        throw new OperationError("The expiry time must be in the future.");
      }
      let code = "";
      if (a.alias) {
        const alias = validateAlias(a.alias);
        if (!alias.ok) throw new OperationError(alias.error);
        code = alias.value;
      }
      const domainId = a.domain ? await domainIdFor(ctx, a.domain) : null;
      await assertSafe(ctx, a.url);
      if (code) {
        if (!(await codeIsFree(ctx, code, domainId))) {
          throw new OperationError(`The alias "${code}" is already in use.`, 409);
        }
      } else {
        code = randomCode();
        for (let i = 0; i < 5 && !(await codeIsFree(ctx, code, domainId)); i++) code = randomCode();
      }
      await takeRateLimit(ctx);
      let passwordHash: string | null = null;
      if (a.password) {
        const { data, error } = await ctx.db.rpc("hash_link_password", { _password: a.password });
        if (error || !data) throw new OperationError("Could not secure the password.", 503);
        passwordHash = data as string;
      }
      const { data, error } = await ctx.db
        .from("links")
        .insert({
          user_id: ctx.user.sub,
          original_url: a.url,
          short_code: code,
          custom_alias: Boolean(a.alias),
          title: a.title?.trim() || null,
          domain_id: domainId,
          tags: a.tags ?? [],
          password_hash: passwordHash,
          expires_at: a.expires_at ? new Date(a.expires_at).toISOString() : null,
          favicon_url: faviconUrlFor(a.url),
          is_active: true,
          is_safe: true,
          click_count: 0,
        })
        .select(LINK_COLUMNS)
        .single();
      if (error || !data) {
        if (error?.code === "23505") {
          throw new OperationError(`The alias "${code}" is already in use.`, 409);
        }
        throw new OperationError(error?.message ?? "Could not create the link.");
      }
      return (await presenter(ctx))(data as LinkRow);
    },
  },
  {
    name: "list_links",
    title: "List links",
    description: "List your short links, newest first. Can search code, URL and title.",
    input: z.object({
      search: z.string().max(200).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      offset: z.coerce.number().int().min(0).default(0),
    }),
    schema: {
      type: "object",
      properties: {
        search: str("Text to find in the code, destination or title"),
        limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        offset: { type: "integer", minimum: 0, default: 0 },
      },
    },
    readOnly: true,
    run: async (ctx, a) => {
      let query = ctx.db
        .from("links")
        .select(LINK_COLUMNS, { count: "exact" })
        .eq("user_id", ctx.user.sub);
      // Characters that have a meaning inside a PostgREST filter are dropped.
      const term = a.search?.replace(/[,()"\\%*]/g, " ").trim();
      if (term) {
        query = query.or(
          `short_code.ilike.%${term}%,original_url.ilike.%${term}%,title.ilike.%${term}%`,
        );
      }
      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .range(a.offset, a.offset + a.limit - 1);
      if (error) throw new OperationError(error.message);
      const present = await presenter(ctx);
      return { total: count ?? data?.length ?? 0, links: (data as LinkRow[]).map(present) };
    },
  },
  {
    name: "get_link",
    title: "Get link",
    description: "Details of one of your links.",
    input: z.object({ link: z.string().min(1) }),
    schema: { type: "object", properties: { link: linkRef }, required: ["link"] },
    readOnly: true,
    run: async (ctx, a) => (await presenter(ctx))(await findLink(ctx, a.link)),
  },
  {
    name: "update_link",
    title: "Update link",
    description: "Change a link's destination, title, tags, expiry, or turn it on or off.",
    input: z.object({
      link: z.string().min(1),
      url: webUrl.optional(),
      title: z.string().max(200).nullable().optional(),
      tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
      active: z.boolean().optional(),
      expires_at: isoDate.nullable().optional(),
    }),
    schema: {
      type: "object",
      properties: {
        link: linkRef,
        url: str("New destination URL"),
        title: { type: ["string", "null"] },
        tags: { type: "array", items: { type: "string" } },
        active: { type: "boolean", description: "false pauses the link" },
        expires_at: { type: ["string", "null"], description: "ISO 8601, or null to remove" },
      },
      required: ["link"],
    },
    destructive: true,
    run: async (ctx, a) => {
      const link = await findLink(ctx, a.link);
      const patch: Record<string, unknown> = {};
      if (a.url !== undefined) {
        await assertSafe(ctx, a.url);
        patch.original_url = a.url;
        patch.favicon_url = faviconUrlFor(a.url);
      }
      if (a.title !== undefined) patch.title = a.title?.trim() || null;
      if (a.tags !== undefined) patch.tags = a.tags;
      if (a.active !== undefined) patch.is_active = a.active;
      if (a.expires_at !== undefined) {
        patch.expires_at = a.expires_at ? new Date(a.expires_at).toISOString() : null;
      }
      if (Object.keys(patch).length === 0) throw new OperationError("Nothing to change.");
      const { data, error } = await ctx.db
        .from("links")
        .update(patch)
        .eq("id", link.id)
        .select(LINK_COLUMNS)
        .single();
      if (error || !data) throw new OperationError(error?.message ?? "Could not update the link.");
      return (await presenter(ctx))(data as LinkRow);
    },
  },
  {
    name: "delete_link",
    title: "Delete link",
    description:
      "Permanently delete a link and its click history. Cannot be undone; confirm with the user first.",
    input: z.object({ link: z.string().min(1) }),
    schema: { type: "object", properties: { link: linkRef }, required: ["link"] },
    destructive: true,
    run: async (ctx, a) => {
      const link = await findLink(ctx, a.link);
      const { error } = await ctx.db.from("links").delete().eq("id", link.id);
      if (error) throw new OperationError(error.message);
      return { deleted: true, code: link.short_code, url: link.original_url };
    },
  },
  {
    name: "get_link_stats",
    title: "Link analytics",
    description: "Clicks for one link: daily totals, countries, devices, browsers, referrers.",
    input: z.object({
      link: z.string().min(1),
      days: z.coerce.number().int().min(1).max(365).default(30),
    }),
    schema: {
      type: "object",
      properties: {
        link: linkRef,
        days: { type: "integer", minimum: 1, maximum: 365, default: 30 },
      },
      required: ["link"],
    },
    readOnly: true,
    run: async (ctx, a) => {
      const link = await findLink(ctx, a.link);
      const since = new Date(Date.now() - a.days * 86_400_000).toISOString();
      type Click = {
        clicked_at: string;
        country: string | null;
        device_type: string | null;
        browser: string | null;
        referrer: string | null;
        ip_hash: string | null;
      };
      const rows: Click[] = [];
      const PAGE = 1000;
      let truncated = false;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await ctx.db
          .from("clicks")
          .select("clicked_at, country, device_type, browser, referrer, ip_hash")
          .eq("link_id", link.id)
          .gte("clicked_at", since)
          .order("clicked_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw new OperationError(error.message);
        rows.push(...((data ?? []) as Click[]));
        if ((data?.length ?? 0) < PAGE) break;
        if (rows.length >= 10_000) {
          truncated = true;
          break;
        }
      }
      const top = (pick: (c: Click) => string | null) => {
        const counts = new Map<string, number>();
        for (const c of rows) {
          const key = pick(c) || "Unknown";
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return [...counts]
          .sort((x, y) => y[1] - x[1])
          .slice(0, 10)
          .map(([label, clicks]) => ({ label, clicks }));
      };
      const daily: Record<string, number> = {};
      for (const c of rows) {
        const day = c.clicked_at.slice(0, 10);
        daily[day] = (daily[day] ?? 0) + 1;
      }
      return {
        link: (await presenter(ctx))(link),
        period_days: a.days,
        clicks: rows.length,
        unique_visitors: new Set(rows.map((c) => c.ip_hash).filter(Boolean)).size,
        truncated,
        daily,
        countries: top((c) => c.country),
        devices: top((c) => c.device_type),
        browsers: top((c) => c.browser),
        referrers: top((c) => c.referrer),
      };
    },
  },
  {
    name: "list_domains",
    title: "List domains",
    description: "Your custom domains and whether each one is verified.",
    input: z.object({}),
    schema: { type: "object", properties: {} },
    readOnly: true,
    run: async (ctx) => ({
      default_domain: await defaultDomain(ctx),
      domains: (await fetchDomains(ctx)).map((d) => ({
        domain: d.domain,
        status: d.verification_status,
        primary: d.is_primary,
      })),
    }),
  },
  {
    name: "list_bio_pages",
    title: "List bio pages",
    description: "Your link-in-bio pages.",
    input: z.object({}),
    schema: { type: "object", properties: {} },
    readOnly: true,
    run: async (ctx) => {
      const [{ data, error }, domains, fallback] = await Promise.all([
        ctx.db
          .from("bio_pages")
          .select("id, username, display_name, domain_id, created_at")
          .eq("user_id", ctx.user.sub)
          .order("created_at", { ascending: false }),
        fetchDomains(ctx),
        defaultDomain(ctx),
      ]);
      if (error) throw new OperationError(error.message);
      const names = new Map(domains.map((d) => [d.id, d.domain]));
      return {
        bio_pages: (data ?? []).map((p) => ({
          id: p.id,
          username: p.username,
          name: p.display_name,
          url: `https://${(p.domain_id && names.get(p.domain_id)) || fallback}/${p.username}`,
        })),
      };
    },
  },
];

export async function runOperation(ctx: Context, name: string, args: unknown): Promise<unknown> {
  const op = operations.find((o) => o.name === name);
  if (!op) throw new OperationError(`Unknown operation "${name}".`, 404);
  const parsed = op.input.strict().safeParse(args ?? {});
  if (!parsed.success) {
    throw new OperationError(
      parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
    );
  }
  return op.run(ctx, parsed.data);
}
