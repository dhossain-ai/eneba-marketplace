# Progress — read first after AGENTS.md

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
