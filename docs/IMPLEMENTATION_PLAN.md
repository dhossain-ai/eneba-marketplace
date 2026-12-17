# Implementation plan — vertical-slice roadmap

Mandatory assignment requirements R01–R09 take priority over approved extensions. Each phase depends on prior gates; do not mark complete without recorded evidence.

| Phase | Scope and dependencies | Targeted verification | Measurable completion gate |
|---|---|---|---|
| 0 — Planning and documentation | Assignment mapped to requirements; approved stack, scope and risks documented. Prerequisite for all phases. | Docs cross-check, Git baseline and transcript coverage review. | Required docs agree; scope and acceptance IDs traceable; repository state recorded. |
| 1 — Working technical foundation | Monorepo, local frontend and Go API, Supabase PostgreSQL migrations/seed, Supabase Auth, token validation and protected DB-backed read path. Prerequisite for all application phases. | Frontend lint/typecheck/build; Go fmt/vet/tests; migration+seed on isolated project; DB read; auth valid/missing/invalid/expired; role denial; integrated FE→API→DB and FE→Auth→API. | Clean reproducible local setup; reviewed non-destructive migrations and idempotent demo seed; verified health, database and authenticated endpoints; secrets ignored. |
| 2 — Database-backed homepage and design system | Requires Phase 1. Build responsive shell/tokens and homepage banner, best sellers, deals from separate API/database reads. | Endpoint/service tests, independent empty/error/loading states, desktop/mobile and accessibility checks. | R01 and R08 pass; no hardcoded promotional/catalog data; three blocks fail/load independently. |
| 3 — Functional catalog and search | Requires Phase 2 and seeded catalog. | API filtering/sort/pagination/search tests; URL refresh/back/share and invalid filter checks; no-results states. | R02/R03 pass with stable pagination and responsive catalog. |
| 4 — Product details, seller offers and guest cart | Requires Phase 3. | Detail/offer availability and price tests; guest cart persistence and stale/invalid offer cases. | R04 and guest-cart portion of R05 pass; server stock/price authoritative. |
| 5 — Complete purchasing journey and digital key delivery | Requires Phases 1 and 4, with reviewed schema constraints. | Price-change/reconfirm, rollback, duplicate idempotency, concurrent allocation, ownership and key secrecy tests. | R05/R06 pass end-to-end using simulated payment and unique fictional keys only. |
| 6 — Customer account and admin | Requires Phase 1 auth and Phase 5 ownership model. Wishlist is optional and subordinate to R01–R09. | Customer isolation, role denial, admin authorization, safe inventory/content management tests. | Required customer profile/history and minimum safe admin scope work; optional wishlist only after core criteria. |
| 7 — Quality and release readiness | Requires Phases 2–6. | Full regression, security/accessibility/mobile checks, production builds and isolated integration tests. | R01–R08 pass; known defects have owners; no unresolved critical/high release blocker. |
| 8 — Deployment and submission | Requires Phase 7 and verified provider constraints. | Public signed-out smoke, deployed commit/config checks, transcript and submission checklist. | R09 passes; URLs, commit, demo guidance and complete AI history are verified and recorded. |

## Delivery rule
Work in small reviewable commits. Preserve existing data; never reset a shared project. Test migrations and seeds against an isolated/test project first. Record skipped checks and transcript gaps honestly in PROGRESS. Wishlist, polish and other extensions must not displace mandatory assignment requirements.
