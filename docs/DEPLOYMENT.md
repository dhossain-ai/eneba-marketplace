# Deployment and submission

## Render automatic deployment verified (2026-12-18)

The owner installed the Render GitHub App with access to `dhossain-ai/eneba-marketplace`. A real push of backend test commit `6f66889cf8d07a8a58227d57b80529ac8eb408af` triggered GitHub Actions run 50322660862. Backend, frontend and the frontend deployment job completed successfully by 15:07:30 UTC; the frontend deployment steps correctly skipped for this backend-only change. Render created automatic deployment `dep-dcikods9v7es73b51eig` at 15:07:35 UTC and reports it live at that commit. Afterward health returned `ok`, all 13 returned deals had an available offer and a higher reference price, `nebla` found Nebula Quest and its offer endpoint returned two offers. The Vercel frontend remains at `7383b5d` because this push changed only a backend test. No migration or manual Render deploy occurred in this verification.

## CI/CD and Phase 7C (2026-12-18)

Phase 7C merge `7383b5d3214dc5d07743ad8b243e3be717d77d5d` is live on Vercel and Render. GitHub Actions run 50317580377 passed frontend and backend checks, then deployed Vercel `dpl_382btPxp4qKKEJRx1QtBLYf6NwFx`. The repository now has the Vercel token and project/organization secrets. The existing Vercel project remains unlinked to Git; the sole configured Vercel trigger is the CI job. The job compares all changes in the push, deploys for frontend or workflow changes, and checks main's head immediately before deployment. An overlapping newer push can cause an older deployment to skip; if the newer push only changes unrelated files, its own job also skips, so check the deployed SHA after overlapping pushes and rerun a suitable deployment if needed. The head check cannot eliminate a push racing after the check.

During the merge, Render was set in its dashboard and Blueprint to `checksPass`, but no automatic deploy appeared. The GitHub owner account's installed-app list then lacked Render, so deployment `dep-dcikcevlot8c73b33a60` of the merge was started manually after CI passed. The subsequent app installation and successful automatic verification are recorded above. Keep the native trigger as the sole Render automatic deployment path.

Live API checks returned 14 catalog items and 13 available deals, with Nebula Quest found for `neb` and `nebla`; product detail returned two offers. Chrome showed the 13-result Deals page, a Nebula search suggestion, and the product page with two seller offers. No purchase was made. Artwork migration `20261218000200` was not reapplied.

## Earlier CI/CD investigation (2026-12-18)

GitHub Actions workflow `.github/workflows/ci.yml` runs frontend lint, typecheck, Node tests and build, and backend Go vet and tests for pushes to main and pull requests. CI passed on `7aa9306`; it is not currently a production deployment gate. GitHub main has no branch protection. Database integration tests needing an isolated database are not configured in CI.

The Vercel connection can access existing project `eneba6/keydistrict`, but its Git context reports no linked project or GitHub namespace. A Git-source deployment failed with `git_info_fail`. Repository secrets include `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`, but not `VERCEL_TOKEN`. Deferred commits `017de41` and `e51d573` were reviewed; their workflow is preserved on `deployment/vercel-deferred` and has not been activated. It lacks backend checks and must be revised to gate and serialize deployment safely before use. Do not enable both native and Actions deployment triggers.

Source-upload deployment `dpl_CWR7hJ885CsV8euh176rVJNXEAT9` is READY and serves the production domain. Its 67 uploaded files were the tracked frontend at `7aa9306`; GitHub CI passed first. This was an explicit API deployment, not an automatic Git deployment. All 15 WebP assets returned 200 and matched the local tracked files by SHA-256. Only after that verification, Supabase migration `20261218000200` was applied; migration history now matches locally and remotely. Live HTTP smoke checks passed for the homepage, catalog, product, account, API health, homepage banners and best sellers, product and offers; unauthenticated orders returned 401. Live API banners and best sellers include WebP references. No browser journey or purchase was tested in this session.

Render was previously configured for native commits on main, but its latest documented backend deployment was manually triggered. No authenticated Render API or dashboard session was available in this investigation; the reason for missing triggers and current dashboard settings remain unverified. Its configured native trigger would not wait for GitHub CI. To meet the requested gate, configure one verified post-CI deployment path per service, remove competing triggers, and guard against older queued runs deploying after newer commits. Do not assume push filtering or branch protection gates deployments.

The [KeyDistrict storefront](https://keydistrict.vercel.app) and [Go API health endpoint](https://keydistrict-api-4re1.onrender.com/healthz) are live on Vercel Hobby and Render Free. Both initially deployed application commit `68c8ddc`. They use the existing Supabase project `mzdbwggbtricsghgyrgj`.

## Render dashboard
1. The existing Blueprint `keydistrict` manages service `keydistrict-api-4re1`; do not recreate it. It uses Go, root `backend`, build `go build -o server ./cmd/api`, start `./server`, health `/healthz` and branch `main`. Its build filter tracks `backend/**` and `render.yaml`. Auto-deploy is set to after CI checks pass and was verified as noted above.
2. Provide `DATABASE_URL` privately using the existing Supabase session pooler URL, URL-encoded password and `sslmode=require`; `SUPABASE_URL` is the project HTTPS URL; `ALLOWED_ORIGIN` is a comma-separated list of exact origins, e.g. `https://YOUR-APP.vercel.app,http://localhost:3000`. Never use `*` or trailing paths. Render supplies `PORT`; the server binds `:PORT`. Go connects and pings the database at startup; `/healthz` reports process health, not ongoing database health. The owner approved using the existing `postgres` login for this rollout. It owns application tables, bypasses RLS and can create roles and databases. Keep its credentials on Render and move to a dedicated runtime role before final release.
3. Native Render Go follows its latest stable 1.x, rather than a pinned version; check it supports `go.mod` (Go 1.25). Its free service sleeps after inactivity and can take about a minute to wake; quotas apply. See [Render Blueprint reference](https://render.com/docs/blueprint-spec), [Go runtime](https://render.com/docs/language-support) and [free service limits](https://render.com/docs/free).

## Vercel dashboard
1. Reuse project `eneba6/keydistrict`, root `frontend`, Next.js preset and Node 22.x. The CI job deploys prebuilt artifacts using the existing GitHub Actions secrets after frontend and backend checks pass. Native Git integration is not connected; avoid enabling it alongside the workflow.
2. In production environment variables set `NEXT_PUBLIC_API_BASE_URL` to the Render HTTPS origin (without a trailing slash), `NEXT_PUBLIC_SUPABASE_URL` to the project HTTPS URL, and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its publishable key. These values are embedded in browser code. Never enter database credentials or a secret/service-role key here. Rebuild after changing values. The build rejects missing values; it does not prove the configured endpoints work.
3. Render allows the stable Vercel origin and `http://localhost:3000`. Add other origins explicitly only when needed.

## Supabase dashboard
1. Auth Site URL is `https://keydistrict.vercel.app`. The production and `http://localhost:3000` origins allow `/account` and `/account\?next=**`. Both Management API and dashboard read-back confirmed these values. Actual email confirmation remains to be verified with a disposable user.
2. Before public launch, confirm exposed-schema permissions, policies and the backend runtime role. On 2026-12-17 read-only inspection found RLS enabled, zero policies and no effective table privileges for `anon` or `authenticated` on the 15 current public marketplace tables, and no non-extension public functions. This is a point-in-time check, not a guarantee about future migrations or all provider configuration. Marketplace operations use the Go API. Migration history matched through `20261217000500`; review and apply any new migration explicitly, never on every deployment and never reset or seed automatically.

## Security and verification
`next@15.5.31` had nested PostCSS 8.4.31 (build-time CSS processing; vulnerable attacker-controlled CSS/source maps) and Sharp 0.34.5 (image processing, potentially reachable via image optimization). Lockfile now selects PostCSS 8.5.35 through a scoped override and Sharp 0.35.6, avoiding a major Next upgrade; audit and build results are recorded in PROGRESS. Revisit the override when Next updates its own dependency. An audit is not proof of complete security.

Live checks passed for both HTTPS services, Render health and database-backed homepage, catalog and search, product detail with two offers, account page, static SVG delivery, unauthenticated orders/admin denial, and allowed and disallowed CORS origins. Chrome rendered the live homepage and product offers. A pattern scan of 14 delivered JavaScript files found the production API origin and no localhost API fallback or private credential patterns. No purchase was made. Email confirmation and Vercel Git-triggered deployment remain open. See PROGRESS for evidence.

## Submission checklist
- [ ] Verify assignment deadline and public evaluator access.
- [ ] Verify R01–R09, demo guidance, deployed commits and known limitations.
- [ ] Complete and review private AI transcript exports for all sessions; supply sanitized history as required.
- [ ] Owner sends submission email.

## Phase 6B deployment status (2026-12-18)

The linked Supabase migration 20261218000100 was applied and the allocated-key trigger verified enabled. Application commit f4a9880 was pushed to main. The existing Vercel CLI identity returned “Not authorized” when deploying to the linked project, so the stable frontend did not receive the new admin page. The Render API initially returned 404 for the new admin overview route and its updated deployment requires verification. Follow the first-administrator procedure in DATABASE.md after the owner identifies and authorizes the target account.

## Phase 6B deployment completion (2026-12-18)

Vercel deployment dpl_6CjrrRNsLJmwRFQycRv7gjqQB5oC is READY on the existing production domain, built from tracked frontend files at 70f801f through the authorized Vercel connection. The local CLI account could not access that project. Render deployment dep-dcieh85bedkc73ek3ukg is live at the same commit, triggered manually after the configured automatic commit deployment did not appear. Investigate the automatic trigger before relying on future backend deploys. Live smoke results and remaining browser checks are recorded in PROGRESS and TESTING.

## Phase 7D frontend deployment recovery

Each successful main push and manual CI dispatch is eligible for a frontend deployment. This includes changes confined to documentation or the backend, so the latest main tree can recover an obsolete frontend deployment. Both CI jobs must pass. CI runs are serialized per ref, so an earlier slow CI job cannot enqueue an obsolete deployment after a newer run. Production deployment jobs also share the existing concurrency group, and the final main-head check skips obsolete commits. This trades an additional frontend build/deploy on unrelated main pushes for simpler recovery; the final head-check race and GitHub's pending-job replacement behavior remain possible. If a deployment is missed, dispatch the CI workflow against main, wait for both checks and the deployment job, then verify the Vercel production commit metadata. Do not rerun an obsolete commit or start a competing production deployment.

## Phase 7D production integration (2026-12-18)

Main fast-forwarded from 1414df1 to approved 0474ce34cdffbcbfdf172cf0bfbabd8b50790ad9. GitHub Actions push run 50332500429 passed frontend, backend and deployment jobs. Vercel production alias keydistrict.vercel.app resolved to READY deployment dpl_GmaMqyP9nAGckjiTmwgVxq6tus7H with metadata githubCommitSha 0474ce34cdffbcbfdf172cf0bfbabd8b50790ad9. Render public health returned HTTP 200 ok; this integration changed no backend paths and its build filter can retain the prior backend commit. No migration or manual deployment performed.

Supabase Authentication > Emails > SMTP Settings showed custom SMTP disabled. The provider's built-in service restricts recipients to organization team members and is limited to two messages per hour, per https://supabase.com/docs/guides/auth/testing-auth-flows. External evaluator self-registration is therefore blocked under current settings. The owner can arrange an evaluator-specific preconfirmed customer account through an appropriate private channel, or configure and test a trusted custom SMTP provider after separately approving that change. Never share administrative access or existing customer accounts.
