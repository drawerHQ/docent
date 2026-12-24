# site

The docent website, docs, and playground. The app is a static Next.js export, served from Cloudflare as the Worker `docent` at docent.drawer.sh.

## Cloudflare

- Build: `pnpm turbo run build --filter=site` writes the site to `apps/site/out`.
- Deploy: `pnpm exec wrangler deploy` from `apps/site` uploads `out/` with the settings in `wrangler.jsonc`: the custom domain, `404.html` for unknown paths, and `/docs` served from `docs.html`.
- `.github/workflows/deploy-site.yml` runs both. A push to `main` deploys only when the repository variable `DEPLOY_SITE` is `true`; running the workflow by hand always deploys. It needs the secrets `CLOUDFLARE_API_TOKEN` (a token that can edit Workers on the drawer.sh zone) and `CLOUDFLARE_ACCOUNT_ID` (the account that holds the drawer.sh zone).

The build writes `apps/site/out/_headers`, which Cloudflare applies to the static files. `/*` sends the content security policy, the other security headers, and a short cache, which covers HTML, Markdown, `llms*.txt`, and `search.json`. `/_next/static/*` replaces that cache with a year-long immutable cache. Each page replaces the policy with hashes for the inline scripts and styles in that page. Cloudflare allows 100 rules and 2,000 characters a line; `scripts/write-headers.mjs` stays inside both.

## Page counts

Cloudflare injects its Web Analytics script on the live site (the drawer.sh zone has it on). It is cookieless, and `_headers` always allows it: `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src`. The footer and the security page say so; change them too if it is turned off.

Self-hosted Umami can count pages as well, and only on this site. Its script stays off unless both of these are set for the build:

- `DOCENT_UMAMI_SRC`: URL of the Umami script
- `DOCENT_UMAMI_WEBSITE_ID`: the Umami website id

When both are set, the root layout adds one deferred script with `data-do-not-track="true"` and `data-exclude-search="true"`, and `_headers` allows that script's origin in `script-src` and `connect-src`. When either is missing, the script is omitted and the policy names no Umami origin. Packages, examples, and fixtures never load it.
