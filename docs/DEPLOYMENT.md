# Deployment and submission

Phase 8A.1 prepares deployment; neither service has been deployed or verified. Reuse Supabase project `mzdbwggbtricsghgyrgj`; do not create or reset a project. No credentials belong in Git or chat.

## Render dashboard
1. Connect the GitHub repository and create a Blueprint from root `render.yaml` on `main`. Review the generated web service: free plan, Go runtime, root `backend`, build `go build -o server ./cmd/api`, start `./server`, health `/healthz`, automatic deploy on commits to `main`. The build filter tracks `backend/**` and `render.yaml`. The service has not been provisioned; confirm the actual dashboard settings.
2. Provide `DATABASE_URL` privately using the existing Supabase session pooler URL, URL-encoded password and `sslmode=require`; `SUPABASE_URL` is the project HTTPS URL; `ALLOWED_ORIGIN` is a comma-separated list of exact origins, e.g. `https://YOUR-APP.vercel.app,http://localhost:3000`. Never use `*` or trailing paths. Render supplies `PORT`; the server binds `:PORT`. Go connects and pings the database at startup; `/healthz` reports process health, not ongoing database health. Prefer a least-privilege runtime database role; the existing role's privileges have not been independently minimized.
3. Native Render Go follows its latest stable 1.x, rather than a pinned version; check it supports `go.mod` (Go 1.25). Its free service sleeps after inactivity and can take about a minute to wake; quotas apply. See [Render Blueprint reference](https://render.com/docs/blueprint-spec), [Go runtime](https://render.com/docs/language-support) and [free service limits](https://render.com/docs/free).

## Vercel dashboard
1. Import the same GitHub repository. Set production branch `main`, root directory `frontend`, Next.js framework preset, npm package manager and framework-default install and build commands. Set Node.js 22 or later supported by Vercel. No `vercel.json` is required. Enable skipping unaffected projects if supported by the project settings; verify its behavior on this monorepo. Vercel deploys from Git automatically; check deployment logs for failures.
2. In production environment variables set `NEXT_PUBLIC_API_BASE_URL` to the Render HTTPS origin (without a trailing slash), `NEXT_PUBLIC_SUPABASE_URL` to the project HTTPS URL, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its publishable key. These values are embedded in browser code. Never enter database credentials or a secret/service-role key here. Rebuild after changing values. The build rejects missing values; it does not prove the configured endpoints work.
3. After the stable Vercel URL is known, add that exact origin to Render `ALLOWED_ORIGIN`. Only explicitly listed origins work; arbitrary Vercel preview URLs are not automatically allowed.

## Supabase dashboard
1. In Authentication → URL Configuration set Site URL to the production Vercel origin. Add `https://YOUR-APP.vercel.app/account` and `http://localhost:3000/account` to redirect URLs (or matching approved patterns if the provider requires them for query strings); confirmation uses `/account?next=...` on the requesting origin. Verify both production and local confirmation links with disposable users. Allow preview origins only deliberately. Keep email quota limits in mind.
2. Before public launch, confirm exposed-schema permissions, policies and the backend runtime role. On 2026-12-17 read-only inspection found RLS enabled, zero policies and no effective table privileges for `anon` or `authenticated` on the 15 current public marketplace tables, and no non-extension public functions. This is a point-in-time check, not a guarantee about future migrations or all provider configuration. Marketplace operations use the Go API. Migration history matched through `20261217000500`; review and apply any new migration explicitly, never on every deployment and never reset or seed automatically.

## Security and verification
`next@15.5.31` had nested PostCSS 8.4.31 (build-time CSS processing; vulnerable attacker-controlled CSS/source maps) and Sharp 0.34.5 (image processing, potentially reachable via image optimization). Lockfile now selects PostCSS 8.5.35 through a scoped override and Sharp 0.35.6, avoiding a major Next upgrade; audit and build results are recorded in PROGRESS. Revisit the override when Next updates its own dependency. An audit is not proof of complete security.

After dashboard setup, check both HTTPS endpoints, `/healthz`, database-backed homepage, catalog/search, product detail, frontend network requests, allowed and rejected CORS origins, and registration confirmation. Inspect browser bundles and configuration for secrets. Do not purchase or consume demo inventory. Record URLs, deployed commits, failures, auth behavior and cold-start observations in PROGRESS. Complete earlier browser/security acceptance gates before final release.

## Submission checklist
- [ ] Verify assignment deadline and public evaluator access.
- [ ] Verify R01–R09, demo guidance, deployed commits and known limitations.
- [ ] Complete and review private AI transcript exports for all sessions; supply sanitized history as required.
- [ ] Owner sends submission email.
