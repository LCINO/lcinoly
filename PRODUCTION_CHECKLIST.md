# Production Readiness Checklist

Run through this before clicking **Publish**. Anything unchecked is a
launch-blocker.

## 1. Environment variables

Client-visible (`import.meta.env.VITE_*`, safe to bundle):

- [ ] `VITE_SUPABASE_URL` — set, matches the production Supabase project
- [ ] `VITE_SUPABASE_PUBLISHABLE_KEY` — anon / publishable key (NOT service role)
- [ ] `VITE_SUPABASE_PROJECT_ID` — matches the target project ref

Server-only (`process.env.*`, never exposed to the browser):

- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_PUBLISHABLE_KEY`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` — required for `client.server.ts` / admin ops
- [ ] `LOVABLE_API_KEY` — only if AI Gateway calls remain
- [ ] Confirm no `SUPABASE_SERVICE_ROLE_KEY` reference anywhere in
      `src/` outside `integrations/supabase/client.server.ts` or
      `*.server.ts` helpers loaded inside handlers

Sanity checks:

- [ ] `.env` is git-ignored; no secret values committed
- [ ] `grep -R "service_role" src/` returns nothing user-facing
- [ ] `grep -R "process.env" src/` only appears in server functions /
      `*.server.ts` (not in components, hooks, or route loaders)

## 2. Supabase policies & schema

Tables and their expected posture:

- [ ] `links` — RLS on; INSERT/UPDATE/DELETE/SELECT scoped to `auth.uid() = user_id`
- [ ] `clicks` — RLS on; SELECT only for the owning user's links; no direct
      INSERT policy (writes go through `log_click` security-definer RPC)
- [ ] `rate_limit_logs` — RLS on; users can SELECT their own; no direct
      INSERT/UPDATE/DELETE policies (writes go through `check_rate_limit` /
      `check_redirect_rate_limit` security-definer RPCs)
- [ ] `user_roles` — RLS on; users read their own, admins manage all
- [ ] `rate_limit_settings` — RLS on; public SELECT, admin-only INSERT/UPDATE

Functions (all `SECURITY DEFINER`, all with `set search_path = public`):

- [ ] `has_role(uuid, app_role)`
- [ ] `check_rate_limit(action, max, window)`
- [ ] `check_redirect_rate_limit(ip_hash, max, window)`
- [ ] `get_link_for_redirect(short_code)`
- [ ] `log_click(short_code, ...)`
- [ ] `increment_link_click(short_code)`

Grants:

- [ ] Every `public.*` table used by the app has explicit `GRANT` statements
      for `authenticated` and (where policies allow) `anon`, plus `service_role`
- [ ] `rate_limit_settings` has `GRANT SELECT ... TO anon, authenticated`
- [ ] `user_roles` has NO `anon` grant (auth-only)

Admin bootstrap:

- [ ] At least one row exists in `user_roles` with `role = 'admin'` for the
      account that should manage rate limits; verify by signing in and
      visiting `/dashboard/admin/rate-limits`

Auth configuration:

- [ ] Site URL and redirect URLs in Supabase Auth include the published
      domain (and any custom domain)
- [ ] Email confirmations set to your intended production behavior
- [ ] OAuth providers you enabled in code are enabled in the Supabase dashboard

Run the linter one more time:

- [ ] Supabase → SQL / advisor linter shows no ERROR-level findings for
      the tables and functions above

## 3. Build & test commands

Run in this order from the project root:

```bash
bun install            # deps up to date
bun run lint           # eslint clean
bun run test           # vitest — rate limit + redirect flow tests must pass
bun run build          # production Vite build must succeed
```

- [ ] `bun run test` → 3 test files, all pass (rate-limit settings,
      create-link block, redirect flow error screen)
- [ ] `bun run build` → completes with no TypeScript or Vite errors
- [ ] `bun run preview` → the built app loads, sign-in works, a fresh
      short link redirects, and `/dashboard/admin/rate-limits` renders
      for the admin account (and 404s / hides for non-admins)

## 4. Smoke test on the deployed preview

- [ ] Create a short link end-to-end
- [ ] Visit the short link in a private window → redirect works
- [ ] Hammer the short link past the redirect cap → "Too many redirects"
      screen appears
- [ ] Create links past the create cap → toast "creating links too
      quickly" appears and no new row is inserted
- [ ] Admin can change caps and the new caps take effect on the next request

Once every box above is checked, you're safe to publish.
