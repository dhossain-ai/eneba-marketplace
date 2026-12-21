# Decisions — index and change log

Baseline 2026-12-17. Approved entries reflect recovered planning; working defaults are author recommendations suitable for review/implementation, not a claim that the owner previously explicitly approved every detail. Canonical details live in linked docs. Do not duplicate specifications here.

| ID | Status | Decision / reason | Authority |
|---|---|---|---|
| D01 | Approved | KeyDistrict name, original purple/yellow UI inspired by Eneba, EUR only, Steam, no duplicated nav/currency selector, actual reference-price discounts | DESIGN_SYSTEM |
| D02 | Approved | Next.js/React/TS, Tailwind/customized shadcn, Go REST, Supabase PostgreSQL/Auth/Storage, monorepo, Vercel + Render targets; aligns assignment | ARCHITECTURE |
| D03 | Approved | URL filters/search, guest cart survives login, price-change communication, idempotent checkout | REQUIREMENTS |
| D04 | Approved | Digital game keys/gift cards, admin-managed sellers/offers/inventory and demo seeded ratings, simulated payments; wishlist is optional after mandatory flows | REQUIREMENTS |
| D05 | Approved | 13 focused docs; separate progress, decisions and complete AI transcript; small Git commits, model/session selection and reviewer gates | AGENTS, ai-history/README |
| D06 | Working default | Go modular monolith, distinct homepage query/endpoint per block rather than microservices | ARCHITECTURE |
| D07 | Working default | Server-verified Supabase tokens and server-managed role; DB access via Go | ARCHITECTURE |
| D08 | Working default | Integer EUR cents, key-derived stock, immutable purchase snapshots; atomic checkout lock + unique idempotency constraints | DATABASE |
| D09 | Working default | Local guest cart, signed-in server cart and retry-safe merge; explicit quote and accept snapshot | DATABASE, API_CONTRACT |
| D10 | Working default | REST v1 interface and bounded pagination, partial + fuzzy name search | API_CONTRACT |
| D11 | Working default | Proposed color tokens/responsive values; validate mobile implementation, preserve approved direction | DESIGN_SYSTEM |
| D12 | Working default | Core flows ahead of extensions, phased gates, isolated DB integration plus E2E | IMPLEMENTATION_PLAN, TESTING |
| D13 | Approved 2026-12-21 | Cloudinary covers/banners via Go-only upload and existing URL fields; preserve local UI/fallback assets; approval before production URL changes/deployment | Owner Cloudinary request; MEDIA |

Open validations: final mobile mockup exact values not confirmed; inspect existing repo/branch; verify free-tier options and actual auth setup before deploy; confirm deadline, transcript availability and any unrecorded final technical approvals. No decisions here indicate implementation completed.

## Log template
Append ID/date, status (proposed/approved/rejected/superseded), decision, alternatives considered, rationale, consequence, approving owner/reference, canonical doc/commit. For supersession reference prior ID and update canonical doc. Minor implementation details do not need an ADR.

## Phase 5A implementation detail (2026-12-17)
D09 working default implemented with a persistent owner/operation merge record and stock-bounded partial acceptance; unresolved guest quantities remain associated with the customer until removed. Quotes are transient and acceptance applies only to the returned review, not a reservation or authorization for a future order. Phase 5B must revalidate all prices, quantities and inventory transactionally. Legacy guest lines without a price snapshot require confirmation of the current price.

## Phase 5B implementation (2026-12-17)

D08 implemented under the approved simulated checkout scope. The existing PAID order is the payment record because there is no external charge or separate settlement lifecycle. Successful attempts persist the canonical request hash and order reference. Rejected attempts roll back completely. The browser keeps an uncertain attempt in account-scoped tab storage across reload and reauthentication. Closing the tab or clearing storage can lose the retry reference. Check order history before starting another purchase. See DATABASE and API_CONTRACT.

## Phase 8A.2 runtime database role (2026-12-17)

The owner approved using the existing `postgres` login for the initial Render deployment after read-only inspection found table ownership, `BYPASSRLS`, `CREATEROLE` and `CREATEDB`. Its Render connection requires TLS. A dedicated runtime role remains a final-release security task. See DEPLOYMENT for the live configuration.

## Phase 7C discovery decisions (working, 2026-12-18)

Use the existing catalog endpoint for debounced suggestions and `deals=true` for purchasable offers below stored reference prices. Keep URL prices in integer cents while accepting decimal EUR at the interface. Use a native modal dialog for mobile filters and explicit seller selection on the detail page. These are implementation decisions pending acceptance testing and owner review.
