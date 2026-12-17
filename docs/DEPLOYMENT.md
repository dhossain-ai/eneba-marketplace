# Deployment and submission

Targets: Vercel (Next.js frontend), Render (Go API), Supabase (PostgreSQL/Auth/Storage), GitHub monorepo. Verify current free-tier availability, quotas, runtime constraints and inactivity/cold-start behavior from official provider docs before provisioning. No paid resources without explicit owner approval. If any target cannot support assignment on free tier, propose equivalent deployment without changing required Go/React stack.

## Local and CI checklist
- Inspect repo first; add .env.example placeholders and ignore private env files, session exports and credentials; lock dependency versions. README exact local setup, migration, seed and tests after successful verification.
- Config working names: frontend NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (public client key as applicable). Backend DATABASE_URL, SUPABASE_URL, configured issuer/audience/key-verification settings, ALLOWED_ORIGINS, PORT. Final names reflect implementation and supported provider settings. Never expose DB password or privileged Supabase key.
- Isolated database for CI/integration, seed reversible demo data. Separate migration/runtime privileges. Configure TLS DB connectivity, pooling and timeouts supported by provider. GitHub CI runs lint/build/test with safe test configuration; report integration tests skipped if no DB.

## Public release
1. Create Supabase project; configure auth redirect URLs for deployed frontend, least privilege and exposed schema policy; configure public artwork storage only if needed. Apply reviewed migrations then safe demo seed.
2. Configure Go service root/build/start and environment, bind configured port/interface, HTTPS public endpoint, health checks, CORS allow only actual development/deployed origins as appropriate. Verify DB access, token validation and protected paths.
3. Configure frontend root and public env, publish Vercel preview then intended release; confirm frontend requests real Go endpoints, not hardcoded content. Handle cold starts/errors visibly.
4. Verify public URLs externally (signed-out browser), including R01–R09. Check signup flow under actual auth/email settings; provide safe demo instructions if needed, never disable protections indiscriminately. No real payment credentials; demo keys only. Keep admin credentials private and provide reviewer access separately if needed.
5. Verify Git remote/branch and submitted commit, frontend/backend deployment commit versions, clean diffs and source visibility for evaluator. Document known limitations and any cold-start expectation based on observed tests.

## Submission checklist
- [ ] Exact seven-day deadline confirmed by owner using registration timestamp.
- [ ] GitHub link(s) open to evaluator.
- [ ] Public working URL opens without account sign-in for browse.
- [ ] Full AI history (MD files or accessible links), covering planning, coding and reviews; inspect links/coverage; remove secrets by documented redaction if necessary.
- [ ] README exact setup, stack, demo instructions, scope, limitations; user can explain schema, search, auth, independent homepage blocks and atomic checkout.
- [ ] Reply to registration email with results. Owner sends.
- [ ] Record deployed URLs, commits and dated release evidence in PROGRESS. Nothing currently verified/deployed.
