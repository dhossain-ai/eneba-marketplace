# Progress — read first after AGENTS.md

## Phase 2 implementation (2026-12-17)
Implemented Go database-backed `/api/v1/home/banners`, `/best-sellers`, and `/deals`, using active rows and purchasable offer prices. Added eight fictional demo products, original local SVG artwork and two banners through idempotent seed SQL; applied the seed directly to the linked development database after `supabase db push --include-seed` only updated its seed hash. Replaced the technical frontend with responsive KeyDistrict homepage and shared pricing/card/banner components. The Phase 1 account flow remains present.

Verification: Go `go test ./...` passed. Frontend `npm run lint`, `typecheck`, `build` passed after fixing one lint error; final lint must be rerun after replacing the cover image element. Live API returned 2 banners, 7 best sellers and 7 deals, with first product at 1799 cents; frontend returned HTTP 200 and a desktop screenshot visibly rendered database content. Chrome mobile screenshot was cropped from a wider viewport and does not prove a true 390px layout. Controlled data update test, explicit empty/error browser checks and end-to-end account browser retest remain pending. Public registration still awaits Supabase email quota relief; npm audit still has 3 earlier findings. Full AI transcript capture remains pending per `docs/ai-history/README.md`.

Exact next action: finish targeted Phase 2 verification of responsive viewport, data mutation propagation, empty/error states and auth browser behavior before accepting this milestone. Phase 3 has not begun.

Last updated: 2026-12-17. Phase 1 code and remote development database foundation are implemented; end-to-end Go/database/auth checks remain pending a local database connection string.

## Current status
- Documentation baseline `775a45b` and initial frontend/backend foundation `81307d9` are on `origin/main`.
- Supabase CLI 2.65.5 linked to confirmed development project `mzdbwggbtricsghgyrgj` (keydis). No existing public tables or migration history were reported before applying migration.
- Migration `20261217000100_foundation.sql` applied remotely; seed applied. `supabase migration list` shows local/remote match; `supabase inspect db table-stats --linked` shows 1 product, 1 offer, 5 fictional keys, 2 sellers, 2 homepage links and 1 banner (estimated row counts).
- Frontend local env contains project URL and publishable key; backend local env has nonsecret settings and empty `DATABASE_URL`. Both files are ignored. Project public JWKS advertises ES256.
- Go 1.27.5 found at `C:\Program Files\Go\bin`; add it to PATH in older shell sessions.

## Verification
`gofmt -w cmd internal`, `go vet ./...`, `go test ./...` passed. Tests include health response and JWT valid/missing/invalid/expired cases. `npm --prefix frontend run lint`, `typecheck`, `build` passed after ignoring generated Next output. Remote migration and seed push completed and table statistics observed. Live Go process, product API, registration/sign-in, authenticated API access, role denial against real project and frontend-to-backend/database integration remain unverified until `DATABASE_URL` is configured and a test account is available. Tests use synthetic JWTs; no real user token has been tested. npm audit still reports 3 findings (1 moderate, 2 high) involving transitive PostCSS and Sharp; release review required.

## AI history
Planning/review transcript exports are pending. Full current session export is unavailable to this agent; these progress notes are not a transcript. Owner must capture complete visible prompts/responses per `docs/ai-history/README.md`.

## Exact next action
Enter the session-pooler PostgreSQL URI into ignored `backend/.env` as `DATABASE_URL` (from Supabase Dashboard → Connect; URL-encode password and use `sslmode=require`). Then launch Go and frontend, verify live product and auth flows, test role denial, and record results. Configure local auth Site URL/redirect URLs in Supabase Dashboard. Do not start Phase 2 until the integrated Phase 1 gate passes.

## Live Phase 1 integration verification (2026-12-17)
The ignored `backend/.env` now has a session-pooler `DATABASE_URL`; the Go API started on port 8080 and connected to Supabase PostgreSQL. `GET /healthz` returned 200/ok. `GET /api/v1/foundation/product` returned the seeded Nebula Quest at 1799 EUR cents. The Next.js dev server returned 200; headless Chrome rendered “API available”, Nebula Quest, €17.99 and the signed-out state from browser-side requests. A request from the configured frontend origin also succeeded.

A disposable user created through Supabase's admin test API signed in with password. A real Supabase access token produced `customer` from `/api/v1/me`; `/api/v1/admin/check` returned 403; Supabase sign-out succeeded and the disposable user was deleted. Missing tokens returned 401 on both protected routes. Prior synthetic JWT tests cover invalid and expired tokens. No credentials or tokens were printed.

Public email registration could not pass: a signup attempt returned HTTP 429 `over_email_send_rate_limit` from Supabase Auth. This is a provider email quota blocker, not proof that registration works. Do not mark Phase 1 fully complete until signup succeeds after the quota resets or owner configures an appropriate test SMTP provider. The temporary frontend auth UI has not been exercised end to end for signup/sign-in buttons in a browser; its browser-rendered data path and Supabase API/Go auth path were verified separately.

Current Git status after this record: see latest commit. AI transcript full export remains pending; this record is only a summary.

## Homepage refinement (2026-12-17)
GPT-6.1 Codex session. Limited homepage sections to six products; tightened cards, wrapped titles and adjusted artwork and mobile layout. Browser viewport checks at 390/768/1440 CSS pixels: document scroll widths 375/753/1425. Screenshots are in docs/screenshots/refined-{390,768,1440}.png. Browser response interception confirmed best sellers empty, deals failed and live banners displayed simultaneously. A temporary one-cent change to the Nebula offer appeared in the API and was restored; frontend propagation remains unverified. Frontend lint, typecheck and production build passed. Account browser verification remains open; public registration remains blocked by Supabase email quota. Earlier dependency findings and missing full transcript exports remain open. Next action: verify account UI and browser propagation.
