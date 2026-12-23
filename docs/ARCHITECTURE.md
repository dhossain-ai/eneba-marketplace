# Architecture — boundaries and stack

## Public homepage delivery (2026-12-23)

The homepage is a server-rendered ISR route with 30-second revalidation of the three public Go homepage endpoints. `home-data.ts` forwards no browser identity, caches only explicit public sections and preserves independent error/empty states. The page awaits the concurrent results before rendering the complete snapshot so the hero is visible before hydration; section-level streaming fallbacks are not stored ahead of the hero. The build seeds content; requests can use the existing public snapshot while origin revalidation wakes Render. The root client cart/auth provider and private API requests remain unchanged and use `no-store`. Product detail/cart/checkout revalidate live prices and inventory; cached homepage data is never purchase authority. Static client router retention is 30 seconds; dynamic retention stays zero. Existing open views/Back/Forward require refresh for a fresh snapshot. No keep-alive or paid cache was added. See PERFORMANCE for measured cold/warm timing, lab results and stale-content limits.

## Customer layout (2026-12-23)

`frontend/app/(storefront)/layout.tsx` owns the customer header, content region and single reusable `StorefrontFooter`. All customer pages, including future routes, must live beneath `(storefront)` to inherit this shell automatically; route groups do not change public URLs. Shared cart/auth providers remain in the root layout. `/admin` stays outside the group and keeps its existing dashboard. The customer shell uses a minimum viewport height and a growing content region; the footer stays in normal flow without overlapping short or long pages.

Informational footer destinations are statically generated from `(storefront)/info/content.ts`, with unknown slugs returning 404. Marketplace/account links reuse existing public routes and query filters; Best sellers targets the existing homepage section. Newsletter simulation is browser-only native email validation and a live status message, with no endpoint, persistence or provider integration.

Cloudinary media update (owner approved 2026-12-21): Go validates administrator uploads and authenticates server-to-server. Supabase remains responsible for PostgreSQL and Auth. Cloudinary supersedes the earlier Supabase Storage artwork target below. Existing product/banner URL fields store public delivery URLs; logos, icons, fallbacks and existing local artwork remain local. See MEDIA.

Approved stack: Next.js (React/TypeScript), Tailwind + customized shadcn/ui; Go REST JSON modular monolith, Supabase PostgreSQL/Auth/Storage, Vercel frontend, Render backend, GitHub monorepo. No Next.js business API as a substitute for Go. Hosting choices are targets; availability and quotas must be verified before depending on them.

## Working defaults
```text
Browser / Next.js frontend
  | Supabase Auth (sign-up/sign-in/session)
  | HTTPS JSON + access token
Go REST API (public + protected routes)
  | parameterized SQL with server-only credentials
Supabase PostgreSQL
  | media metadata / asset references
Supabase Storage (public demo artwork only)
```
Go owns catalog queries, homepage content, offers, carts, checkout, orders and admin. Auth provider owns passwords and identity. Browser must never directly access transactional inventory/orders tables. Use dedicated least-privilege DB runtime role when practical; restrict exposed schemas/tables and configure RLS/grants to deny unauthorized access if they are exposed through Supabase. Separate migration credentials from runtime. No service-role key in client.

## Layout (adapt to existing repo)
```text
frontend/          Next.js application
backend/
  cmd/api/         process entry point
  internal/        config, HTTP, auth, catalog, home, cart, checkout, orders, admin
  migrations/      ordered SQL migrations
  seed/            deterministic demo seed
docs/              project documentation and transcript guide
AGENTS.md
README.md
```
Modules group handlers, business service and DB access where useful; avoid needless interface layers. Shared helpers for HTTP responses, auth context, validation and transaction boundaries. One deployable Go service; each homepage block has distinct query/service and API response. No additional distributed services required.

## Authentication and authorization
Supabase Auth handles identity and access-token lifecycle. API validates token cryptographically with the project's configured supported verification method (asymmetric keys/JWKS preferred when configured; otherwise provider-supported verification). Validate algorithm, signature, issuer, intended audience, expiry and subject; reject wrong-project or malformed tokens. Never trust unverified decoded claims. Derive actor from verified subject. Roles come from server-managed profile data, not client-editable metadata. All owner-scoped reads/mutations constrain by actor and resource; enforce admin guards centrally plus service checks. Browser obtains token through provider SDK, sends Authorization bearer, never logs token. Use safe SDK session management; avoid manually persisting sensitive credentials. On session expiry show sign-in and preserve guest/cart state safely. Configure explicit CORS allowed origins, HTTPS, request limits, sanitized errors and token-safe logging. No credentials in URL.

Catalog, server-authoritative totals, atomic checkout and ID ownership rules are specified in DATABASE/API_CONTRACT. Frontend may cache public content briefly, never cache private keys/orders across users. Use reasonable timeouts, cancellation, connection pooling appropriate to host limits. No background queue needed for simulated payment.

## Developer ergonomics
Pin versions once initialized; use Go module and frontend package lock, consistent scripts, environment validation, migrations and reproducible seeds. Establish local health and CI early. Keep host adapters thin; deploy frontend/backend separately from same repo. The technical partner verifies actual configuration before release.

## Phase 1 implementation
Supabase CLI owns migration history in supabase/migrations. Go uses a server-only PostgreSQL connection, pgx pool, and Supabase ES256/RS256 JWKS validation for protected endpoints. The browser uses only the Supabase publishable key. Local auth UI and database read are temporary integration checks.
