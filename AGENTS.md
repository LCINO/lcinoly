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
- Click analytics: every redirect path (client flow, SSR-301, apex worker) must log via the `log-click-advanced` edge function with full visitor context (ip_hash, UA, language, referrer, domain_id); the apex worker must NOT log interstitial bounces to the app (the app's client flow logs those) to avoid double-counting. Edge paths hash the visitor IP (`lcinoly-ip:` salt) for ip_hash; the client flow hashes its localStorage client key.
