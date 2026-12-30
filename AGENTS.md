<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Technical decisions

- Custom-domain backend uses Cloudflare for SaaS Custom Hostnames (not Vercel): credentials live in `platform_integrations` (integration_name `cloudflare`) accessed only through SECURITY DEFINER RPCs (`save_cloudflare_integration`, `get_cloudflare_integration_status`, `get_cloudflare_credentials`) that re-check admin role; domain add/check/remove server functions are in `src/lib/cloudflare.functions.ts`.
- Click analytics: browsers log through the `log-click-advanced` edge function, which reads their place from their own address. Servers (SSR 301, router Worker, WordPress plugin, lcino.com) must NOT call it, because it would see the server's address; they use `recordServerClick` / `POST /api/click` (`src/lib/click-log.ts`) and pass the visitor's country, city, UA, language, referrer and IP hash. The router and plugin must NOT log interstitial bounces to the app (the app's client flow logs those). IP hashes use the `lcinoly-ip:` salt; the client flow hashes its localStorage client key.
