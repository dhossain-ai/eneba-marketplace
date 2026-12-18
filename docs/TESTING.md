# Testing and acceptance evidence

Prioritize business integrity and required user journeys. Use Go unit/integration tests, frontend targeted unit/component tests, and a small browser E2E suite (Playwright or equivalent); choice of runner and commands documented once installed. Integration tests need a real isolated PostgreSQL instance/schema to exercise locks and constraints; mocks alone are insufficient. Seed test accounts and fake keys; never reset shared/live data. Verify CI reproducibly.

| Gate | Required scenarios |
|---|---|
| Homepage/catalog/search | Each block backend-driven; independent error/empty; filter/sort URL round-trip/back; partial + typo; pagination bounds/stable sort; out-of-stock display |
| Product/pricing | Compare offers; correct seller/platform/region; current/reference cents and valid discounts; no reference -> no discount; no phantom inventory |
| Auth | Register/sign-in/sign-out; missing/expired/wrong issuer/invalid signature token rejected; customer cannot admin; user A cannot read user B cart/orders/keys; no role escalation; private cache isolation |
| Cart | Guest add, reload, login merge, repeat merge, sign-out account isolation; quantity limits; stale stock and stale prices communicated |
| Checkout | Success total and exact unique allocation; out-of-stock no effects; changed price requires consent; simulation failure and DB error rollback; same actor/key+payload replay, same key different payload conflict; different actors independent; concurrent same-key only one order; distinct-key competition for final stock cannot oversell; timeout after commit recoverable |
| Orders | Owner-only history/detail, immutable snapshots despite later offer edits, no raw codes in public/admin listings or logs |
| Admin | Role guard on direct endpoint, server validation, duplicate keys rejected, deactivate safely, allocated keys cannot be edited/removed, home content visible via API |
| UX/accessibility | Mobile 320/390, tablet, desktop 1440; no overflow; readable prices and forms; keyboard and focus states; form errors; slow/failed request and duplicate taps |
| Release | production public URL from incognito, register/login, search, product, checkout fake key, refresh/history, backend health, no secrets, documented demo/admin access |

For concurrency assert DB invariants, not only HTTP responses. Automated tests should assert state before/after failed transactions and key allocation counts; run race checks when practical. Frontend lint/typecheck/build, Go format/vet/test, migrations/seed repeatability. Track actual tool versions and commands in README. Run targeted tests per task and full release suite at gates. Redact sensitive values from test logs.

Evidence format: date, task/commit, environment, exact command or manual steps, actual result and counts where known, artifact/screenshot path, unresolved failures, not-run checks and reason. No invented passing results. Reviewer may request reproduction or independent audit before approval. Final report maps R01–R09 from REQUIREMENTS to evidence.

## Phase 3 browser checks still required
The supported computer-use runtime was unavailable in the 2026-12-17 session, and an automated Chrome process launch was rejected by the execution policy. The saved mobile screenshot is cropped and is not viewport evidence. With the API and frontend running, use a browser's device toolbar at 320px and 390px CSS width:

1. Open `/products`, inspect that the page has no horizontal overflow, toggle Filters with mouse and keyboard, and select Steam and Europe. Confirm cards, controls and focus are usable.
2. Add a search, a price bound and a sort; reload, then use Back and Forward. Confirm URL, search text, controls and results agree each time. Use Next/Previous with enough results, and check pagination state the same way.
3. From the homepage follow All games, Steam, Gift cards, Deals and both Explore all links; confirm each destination's URL and results. Submit the global search and check its results.
4. Search for a nonsense term and verify the no-results guidance. With a local test proxy or browser network interception, return an empty product list and then a failed products response; verify the distinct empty and error messages. Restore normal network behavior afterwards. Also test a failed facets response.
5. Repeat at desktop width, record CSS viewport sizes and screenshots, and check keyboard focus and clear filters. A screenshot captured from a wider viewport does not satisfy the mobile check.

## Phase 4 product and cart manual checks
With the frontend and API running, open a homepage card and a promotion for Nebula Quest and confirm the product page. Open a catalog card and confirm its destination. On Nebula Quest add each seller, add the same seller twice, inspect the badge and cart subtotal, refresh, change quantities and remove each item. Check Ember Vault's unavailable offer cannot be added. In isolated test data change a price or stock, reload the cart, and verify current prices and unavailable quantities are shown. Repeat at 320px, 390px and desktop widths; check keyboard navigation and horizontal overflow. Test API failure and missing products. Browser checks and screenshots were not performed in the Phase 4 session; no browser execution restriction was bypassed.

## Phase 5A verification and remaining browser checks
2026-12-17: isolated PostgreSQL 17 Alpine Docker container, separate fresh database, minimal `auth.users` and anon/authenticated roles, foundation and 20261217000500 migrations. `KEYDISTRICT_TEST_DATABASE_URL` pointed only to that database. `go test ./...` passed including concurrent same-operation merges (eight requests), empty and existing cart merges, replay, operation conflict, separate actors, stock cap and retained quantities, invalid quantity, changed and stale accepted prices, exact totals, inactive seller, and zero allocated inventory. `go vet ./...` passed. Run the integration test only against a fresh disposable database: it inserts fixed fixture identifiers and does not clean them up. It skips if the test URL is unset. `node --test frontend/tests/cart.test.mjs` passed 5 tests; frontend lint, typecheck and build passed. Existing public registration quota, earlier browser acceptance and release gates remain open.

Manual browser checks still required: use two test accounts and isolated data to add guest items, refresh, sign in/register, verify the badge and persisted cart, merge into an existing cart, retry after an interrupted request, and inspect retained out-of-stock quantities. Change an isolated offer price and stock and verify explicit confirmation and disabled readiness. Sign out, switch accounts, expire a session and check that no prior account cart or pending items appear. Exercise slow/failed requests, multiple tabs, keyboard operation and 320/390/desktop widths. Browser automation was not run; the earlier browser execution restriction was not bypassed.

## Phase 5B verification (2026-12-17)

Use a fresh disposable postgres:17-alpine database for each suite. Create anon and authenticated roles, schema auth and auth.users(id uuid primary key), then apply all five migration files in lexical order with psql ON_ERROR_STOP. Set KEYDISTRICT_TEST_DATABASE_URL only for the test process. Never point it at development or production. The fixtures insert fixed users, change catalog data and add a checkout constraint to force a late error. Without this variable the database tests skip.

Passed in backend with isolated databases, `go test -count=1 ./...` and `go vet ./...` on Windows, `go test -race -count=1 ./...` in golang:1.25 Linux (native Windows race mode lacked cgo). TestCartIntegration exercises authenticated merging. TestCheckoutIntegration uses signed test JWTs and checks single and multi-product orders, multiple units, cents, duplicate races and discarded response replay, changed payload, same-cart distinct attempts, final-stock competition, stale prices, cart mismatch, inactive catalog rows, decline, rollback after cart deletion, owner isolation, no-store, snapshots and key-free summaries. Assertions include committed claim, order and item counts, cart quantities, distinct key allocations per offer and totals. Frontend `npm run lint`, `npm run typecheck`, `node --test tests/cart.test.mjs tests/checkout.test.mjs` (7 passed) and `npm run build` passed.

Browser acceptance pending on isolated fixtures. Sign in with a guest cart, confirm changed prices, simulate decline, retry after a fresh review, double-click pay and interrupt the response after commit. Reload the tab and recover the same reference. Check totals, badge, history, clipboard permission denial, expired sign-in and account switching. Try a second account with the first order URL, concurrent edits in another tab, mobile layouts and keyboard navigation. Keep codes out of screenshots.

## Phase 6A account verification

2026-12-17: `node --test frontend/tests/*.test.mjs` passed 9 tests, including local return URL checks and order totals at 0, 12, 13, 24 and 25. Frontend `npm run lint`, `npm run typecheck`, and `npm run build` passed. A fresh disposable PostgreSQL 17 Alpine container with the five migrations passed `go test -count=1 ./...`, including signed actor isolation, empty order list, owner detail, 404 for another owner, no-store and no keys in order summaries. The first setup attempt used the wrong migration path and failed for missing tables; the corrected run passed in a new container. No production data was used. These tests do not establish browser UI behavior.

Manual browser acceptance remains required, using isolated test accounts and fictional keys:
1. Signed out, open `/account`, `/orders` and an order detail URL. Check protected states, then sign in and confirm return to the requested order; test a catalog URL with filters and confirm its query survives sign-in. Test invalid credentials, expired session and both confirmation-required and immediate-session registration. Configure the Supabase redirect allowlist for `/account` on the intended site, then follow a confirmation email and check the return destination.
2. With a new account, verify its email, empty purchases and catalog link. With a populated account, compare the three recent orders with history, open a detail and retrieve keys. At exactly 12 orders verify there is no next page; at 13 verify both pages and back navigation.
3. Sign out and sign in as a second account. Verify no first-account profile, cart, orders or keys appear; open the first account's order URL and confirm rejection. Repeat with an expired session and a delayed request during account switching.
4. Add guest items, refresh, sign in from the cart, and verify merge, badge and checkout continuation. Repeat after email confirmation and with unavailable items. Exercise keyboard focus and all controls at 320px, 390px, tablet and desktop; check for overflow and capture screenshots without codes or credentials.

Browser automation was not available in this session. Earlier registration quota, earlier browser acceptance, transcript review, dependency and release gates remain open.


## Phase 6B administration

Use two fresh disposable PostgreSQL databases with the minimal `auth.users` fixture and `anon` and `authenticated` roles, then apply all repository migrations to each. The existing cart and checkout suites use `KEYDISTRICT_TEST_DATABASE_URL`. The admin mutation suite uses a different database set in `KEYDISTRICT_ADMIN_TEST_DATABASE_URL`. The suites use fixed fixture IDs and perform real writes, including simulated orders, so use fresh databases for each run. They skip when their corresponding variable is unset.

Phase 6B verification on PostgreSQL 17 Alpine used two separate databases in a loopback-only Docker container. `go test -count=1 -v ./...` passed, including customer and anonymous rejection across the admin routes, client profile write denial, catalog creation and editing, offer and invalid-input checks, atomic duplicate rejection, allocated key update and delete rejection, snapshot and owner isolation checks, banner ordering and visibility, and best-seller and deal propagation through public endpoints. `go vet ./...`, `npm run lint`, `npm run typecheck`, `node --test tests/*.test.mjs` (9 tests) and `npm run build` passed. The frontend build used placeholder public settings. The tests used signed test JWTs and separate PostgreSQL databases.

### Outstanding browser acceptance

Run in an isolated environment using authorized disposable admin and customer accounts.

- Open `/admin` signed out, then sign in as a customer and confirm access is denied. Sign in as an admin, switch accounts or sign out in another tab, and confirm the workspace clears.
- Navigate all seven sections at 320, 390, 768 and desktop widths. Check keyboard focus, horizontal table scrolling, long product names, form errors, loading and retry states, and status announcements.
- Create and edit a product and seller, add an offer, change its price, import fictional keys and retry a duplicate import. Confirm low/out-of-stock labels and verify the new price and availability as a customer.
- Complete one simulated purchase, then deactivate catalog records. Confirm the admin listing shows the original products, sellers and totals and the customer receipt retains its key and snapshots.
- Add and reorder banners and product placements, hide a visible item, then reload the storefront and verify the rendered change. The existing storefront renders up to six products per section and uses a single banner on narrow screens.

## Phase 7A verification checklist

- Unit regression `node --test tests/*.test.mjs`: 10 passing, including unresolved populated guest snapshot, resolved snapshot, quantity edit, and legitimate empty cart.
- Browser gate pending: at CSS widths 320/360/390/768/1024/1440 record actual innerWidth and scrollWidth, verify one header across homepage/catalog/product/cart/account/orders, search query preservation, active navigation, badge and touch targets. Capture 390/768/1440 screenshots and visually review.
- Throttle guest product/offer fetch after adding an offer, open cart, then change quantity and remove last item. Verify loading status until current snapshot resolves, no transient false subtotal, correct EUR amount when resolved, and legitimate empty state. Test failed availability request and retry via refresh. No checkout submission needed.

## Phase 7A visual acceptance (2026-12-18)

Passed on the local implementation worktree, `feature/phase-7a`, with UI fixes in `c30ef19`. Playwright 1.66.1 used the existing Chromium headless shell (revision 1255). The production Next.js build ran at `http://localhost:3108` with placeholder auth configuration. Public demo API GET responses were retrieved and cached within the isolated browser test, then fulfilled through Playwright routing. Non-GET API requests were blocked by the test. No production frontend, authenticated operations or database writes were involved.

| Actual CSS width | Home | Catalog | Product | Populated guest cart | Signed-out account | Document scroll width |
|---|---|---|---|---|---|---|
| 320 | Pass | Pass | Pass | Pass | Pass | 320 |
| 360 | Pass | Pass | Pass | Pass | Pass | 360 |
| 390 | Pass | Pass | Pass | Pass | Pass | 390 |
| 768 | Pass | Pass | Pass | Pass | Pass | 768 |
| 1024 | Pass | Pass | Pass | Pass | Pass | 1024 |
| 1440 | Pass | Pass | Pass | Pass | Pass | 1440 |

All 30 combinations had exactly one storefront header, loaded Montserrat Variable in `document.fonts`, no document horizontal overflow, and 3px solid keyboard focus on the first Tab stop. Account/cart controls were at least 44x44px, search submit 50x48px. The search form focus-within outline measured 2px; mobile touch-emulated search for Nebula routed to `/products?q=Nebula`, displayed a matching product and preserved the input. Gift cards touch navigation routed to `/products?kind=gift_card` with an active link. Reduced motion measured `0.00001s` transition and animation durations. No page errors were recorded. This covers Chromium and emulated touch, not physical devices or other browsers.

Cart regression: an actual guest add-to-cart action selected Nebula Quest at €17.99. Product detail response was delayed by 1800ms on cart navigation, quantity change and refresh; a MutationObserver recorded main text before hydration and after each DOM mutation. Loading appeared and there was no false €0.00 or empty cart text in 26 initialization snapshots, 2 quantity-change snapshots, or 26 refresh snapshots. Resolved subtotals were €17.99, €35.98 after quantity 2, and €35.98 after refresh. Removing the last line produced the genuine empty state. A failed availability request was not induced in this run. Final affected checks: production `npm run build` exited 0 (including lint/type validation); `node --test frontend/tests/cart.test.mjs` exited 0, 6/6 tests. Existing backend tests were not repeated.

Full-page screenshots of all five page types at 390, 768 and 1440 CSS pixels were captured and visually reviewed after fixes. Files are in [screenshots/phase7a](screenshots/phase7a), named `home-{width}.png`, `catalog-{width}.png`, `product-{width}.png`, `cart-{width}.png`, `account-{width}.png`. Images are un-cropped captures of demo content. A small green shield overlay is visible in the browser capture environment; its origin was not investigated. The isolated test script and quantitative JSON are preserved privately under the AI history directory as `2026-12-18-phase7a-visual-audit.cjs` and `2026-12-18-phase7a-visual-results.json`. There is no Playwright dependency change in the project.

## Phase 7C checkpoint

`frontend/tests/phase7c-smoke.cjs` runs a partial intercepted-response browser smoke at 320, 390, 768 and 1440 CSS pixels against a local server on port 3197; it currently requires locally available `playwright-core` and Chromium. It does not replace the complete search, catalog, Deals, cart and error acceptance matrix recorded in PROGRESS.

## Phase 7C targeted acceptance (2026-12-18)

`frontend/tests/phase7c-acceptance.cjs` passed against the real Go API and isolated PostgreSQL 17 seed plus post-seed Phase 4 competing-offer fixture. Before running, in the disposable database only, set Quiet Frontier reference to 899 cents and Solar Drift reference to null; start API at `localhost:18087` and Next at `localhost:3198` with matching CORS and `NEXT_PUBLIC_API_BASE_URL`. Set `NODE_PATH` to an existing Playwright Core installation and optionally `QA_BROWSER`, `QA_API`, and `QA_SITE`. The script reads real API data, temporarily intercepts browser GETs for delays/errors, and writes screenshot evidence. It expects seeded IDs to be dynamic and does not touch production.

Passed: complete genuine-deal inclusion/exclusion, partial and fuzzy search, combined filters and integer-cent bounds, ascending sort and pagination; browser stale-response race, keyboard selection, empty/error states, mobile drawer, EUR conversion, refresh/history, exact competing seller in guest local storage, unavailable and missing product. Images `screenshots/phase7c-acceptance/` contain original artwork; local browser overlays are visible. Authenticated cart and physical devices were not tested. No application fixes were needed. Earlier viewport smoke and build were not repeated.

## Phase 7D customer journey verification (2026-12-18)

Production build used an isolated copy of the frontend on the same drive, with placeholder API and Supabase configuration, to avoid existing development processes writing the repository's .next directory. Chromium was launched through the existing Playwright Core installation.

- `phase7d-responsive.cjs` at 390, 768 and 1440 CSS pixels: delayed guest cart resolution, no false zero subtotal, quantity increment from one to two, EUR 35.98 subtotal, reload persistence, visible keyboard focus, reduced-motion control transitions, registration toggle, password visibility and no horizontal document overflow.
- `phase7d-checkout-fixture.cjs` at all three widths: intercepted auth/API responses, guest merge, unavailable-stock warning and recheck, changed-price confirmation, successful and declined simulations, failed network response, reload and identical retry key/payload, masked key reveal/hide, clipboard feedback, account overview and order history, logout, no horizontal overflow. These are isolated UI fixtures.
- `phase7d-database.cjs` at 1440: real Go HTTP handlers and a new loopback-only PostgreSQL 17 Alpine container, with all repository migrations and seed. Local RSA-signed fixture tokens exercised the existing JWT verifier. The first run committed successfully but the browser assertion ran before detail loading finished. After fixing the wait, a fresh account pair passed. A decline returned 409, a successful checkout returned 201 before its response was intentionally discarded, and retry returned 200 with the identical key/body. The order detail provided exactly two keys; owner copy feedback worked; order summaries excluded key values; the other account received 404 and had an empty order history. SQL independently confirmed one order and two allocated keys at 3598 cents for each purchasing account, and two committed checkout claims across both runs. No production inventory or account was accessed.

Screenshots are in `screenshots/phase7d` (15 captures across cart, auth, checkout, dashboard and order detail). The captured checkout and orders use synthetic fixture data and hidden keys. Representative desktop and mobile images were visually reviewed. The local browser environment displays a small shield overlay.

### Reproduce the local database browser check

Use an isolated frontend production build with placeholder public API origin https://example.com and Supabase origin https://example.supabase.co; serve on localhost:3202. Set NODE_PATH to Playwright Core, QA_BROWSER to local Chromium and optionally QA_BASE_URL. The UI-only fixture tests also work with any matching port via QA_BASE_URL.

For the database test, start a new disposable postgres:17-alpine container bound only to 127.0.0.1:55472 with the test-only connection settings in `frontend/tests/fixtures/phase7d/local-api.go`. Create auth schema, auth.users(id uuid primary key), and roles anon/authenticated. Apply migrations in lexical order and seed.sql. Insert the fixture UUIDs 10000000-0000-0000-0000-000000000001 and 10000000-0000-0000-0000-000000000002 into auth.users. Copy backend/go.mod, go.sum and internal into a separate directory and copy the fixture harness there as main.go. Run go run . in that isolated directory; it binds 127.0.0.1:18092 and uses only the disposable local database. Run node frontend/tests/phase7d-database.cjs. Use a fresh fixture database and accounts for each rerun, since successful checkout allocates inventory. The harness is only for local testing.

Actual Supabase email/password sign-in, email confirmation and provider session expiry were not tested in this phase because authorized test credentials were unavailable. The earlier Supabase email-quota failure remains documented; quota availability was not retested. Real database acceptance used local signed tokens and verified API authorization and account isolation. Physical devices, other browsers, and live production pipeline execution remain unverified. No backend application behavior changed, so the backend unit suite was not rerun.

## Phase 7D final acceptance (2026-12-18)

The owner approved representative visual and technical review. Hosted Supabase Auth was tested through the actual frontend SDK on an isolated production build (localhost:3203), the unchanged Go API (localhost:18095) using the hosted project's real JWKS, and a fresh loopback PostgreSQL 17 container with repository migrations and seed. Only the hosted Auth identities were temporary; marketplace writes were local.

| Acceptance check | Observed result |
|---|---|
| Public email registration | HTTP 200; UI displayed confirmation instructions; no session issued |
| Correct password before confirmation | HTTP 400, email_not_confirmed |
| Email confirmation | Hosted Auth user showed confirmed timestamp after the owner received and followed the link |
| Confirmed password sign-in | Passed on the newly confirmed registration account and two disposable administrator-confirmed accounts |
| Invalid password | Invalid login credentials displayed; no session |
| Guest cart and checkout return | Preserved on reload, merged into the signed-in account; returned to cart and protected cart API contained the expected line |
| Protected access and account switching | Missing tokens 401; owner order 200; switched account received 404 for the same order and had empty own orders/cart |
| Logout | UI cleared local session and returned to sign-in |
| Invalidated session | Real hosted logout revoked the second test account's refresh session; advancing its cached expiry triggered a real provider refresh and the UI returned to sign-in with no cached session |
| Isolated purchase | One simulated order, one allocated fictional key, total 1799 cents in the disposable database |

Natural JWT lifetime expiry was not timed for an hour. Revoked refresh-session recovery was exercised against the real provider with an advanced local expiry timestamp. The first post-confirmation assertion ran before cart synchronization completed; the rerun waited for the enabled checkout review action and passed. No application changes were warranted. All three newly created hosted Auth identities were removed after verification; the isolated database was stopped. Production marketplace inventory and provider configuration were untouched.

The previous email rate-limit failure did not recur on the single owner-authorized address. Supabase documents a shared built-in email quota of two messages per hour and a restriction to project organization members ([rate limits](https://supabase.com/docs/guides/auth/rate-limits), [test auth flows](https://supabase.com/docs/guides/auth/testing-auth-flows)). No settings were changed; bulk email delivery and the exact installed SMTP configuration were not tested.

`frontend/tests/phase7d-auth-acceptance.cjs` is the reusable password/account isolation browser test. Run only against the loopback disposable backend and database, with a localhost:3203 frontend built using the hosted Supabase URL and publishable key and localhost:18095 API. Provide QA_SUPABASE_URL, QA_SUPABASE_KEY, QA_BROWSER, NODE_PATH and QA_ACCOUNTS pointing to a private JSON array of two confirmed disposable identities (id, email, password; fixture emails match the script's documented test prefix). Seed matching auth.users IDs in the isolated database. Public email registration and confirmation were verified separately with an owner-controlled inbox. Do not retain passwords or authentication tokens in Git.

Branch CI run [50328777498](https://github.com/dhossain-ai/eneba-marketplace/actions/runs/50328777498) on 1210ed0 passed frontend and backend jobs, including lint, type checking, Node tests, production build, Go vet and Go tests. Deployment was skipped. The subsequent final-acceptance test/documentation commit requires its own branch CI dispatch.

## Phase 7D live production smoke (2026-12-18)

After deployment of 0474ce3, Playwright Chromium against https://keydistrict.vercel.app loaded homepage, catalog cards, search suggestions, Nebula product offers, added an offer to guest cart, followed sign-in to checkout, and confirmed signed-out orders page requires sign-in. Render https://keydistrict-api-4re1.onrender.com/healthz returned 200 ok; unauthenticated /api/v1/orders, /cart and /me returned 401. No production purchase was submitted. Hosted Supabase sign-in and confirmation were verified during final acceptance against isolated marketplace data; authenticated production browser smoke was not repeated. The first attempted API shell check accidentally used the local frontend env URL (localhost:8080), then was corrected to the actual Render endpoint above.
