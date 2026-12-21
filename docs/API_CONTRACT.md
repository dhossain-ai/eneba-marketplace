# API contract — Go REST JSON v1

Media selector adds admin-only `GET /admin/media/images?cursor=...` (bounded KeyDistrict library with `assets` and `next_cursor`) and `POST /admin/media/import` (`{url,kind:covers|banners}` → 201 asset). Import accepts validated public HTTPS raster images, no redirects/proxies/private addresses, 10 MiB and 20-second download timeout. Library returns 400 for invalid parameters and 502 for provider failure; imports return 422 for unsafe URLs/content and 413 for excess size. Media and existing multipart operations retain 401/403 role enforcement. Admin offers and order items add optional `product_artwork_url`, derived from current catalog data without changing paid snapshots. See MEDIA.

Administrator media: `POST /api/v1/admin/media/images` accepts multipart `file` and `kind=covers|banners`, protected by the stored-role guard. Returns 201 `{data:{url,public_id,width,height}}`; save the URL through existing product/banner endpoints. JPEG/PNG/WebP only, 10 MiB and bounded dimensions. Errors: 400 malformed multipart, 401/403 authorization, 413 too large, 422 invalid image/kind, 503 unconfigured, 502 provider failure. See MEDIA for exact limits. Other endpoints retain their JSON contract.

Working defaults; implement with typed frontend clients and documented examples. Prefix /api/v1 except /healthz. HTTP JSON, UTF-8, consistent status codes. Public GET endpoints cacheable if appropriate; private responses no-store. Never expose SQL details, keys on catalog routes, tokens or secrets. Authorization: Bearer <access-token> for protected endpoints. Actor resolved by server. JSON body size limits, parameter allowlists, bounded pagination and quantity. Response envelope: success {"data": ...,"meta": ...} where meta optional; errors {"error":{"code":"PRICE_CHANGED","message":"...","details":{...}}}. HTTP 400 invalid syntax/parameters, 401 missing/invalid token, 403 role denial, 404 missing/hidden owner resource, 409 state conflict, 422 valid JSON but invalid request, 429 throttling where applied, 500 sanitized error. Stable error code not free-text parsing.

| Method / path | Access | Contract |
|---|---|---|
| GET /healthz | Public | minimal process health; readiness optionally separate, never config |
| GET /home/banners | Public | ordered active banner content |
| GET /home/best-sellers | Public | ordered product summaries from backend |
| GET /home/deals | Public | ordered product summaries from backend |
| GET /products | Public | q, platform, region, min_price_cents, max_price_cents, sort, page, limit; returns summaries + pagination |
| GET /products/{slug} | Public | product details, availability |
| GET /products/{slug}/offers | Public | seller offers, authoritative price and available quantity |
| GET /facets | Public | supported platforms and regions |
| GET /me | Customer | profile/role |
| GET /cart | Customer | current owner cart with current prices and last accepted values |
| PUT /cart/items/{offerId} | Customer | set quantity + seen price; zero removes; return authoritative cart |
| POST /cart/merge | Customer | retry-safe guest merge + adjustments, stable merge id |
| POST /checkout/quote | Customer | current items, exact totals, conflicts/changed prices |
| POST /checkout | Customer | accepted item snapshot; Idempotency-Key required |
| GET /orders | Customer | actor's own paginated orders, no key values in list |
| GET /orders/{id} | Customer | actor's order with purchased demo keys and immutable snapshots |
| GET /wishlist | Customer | saved products |
| PUT /wishlist/{productId} | Customer | idempotent add |
| DELETE /wishlist/{productId} | Customer | idempotent remove |
| GET/POST/PUT /admin/products, /admin/sellers, /admin/offers | Admin | list/create/update with IDs on PUT; deactivate instead of destructive delete |
| GET/POST /admin/offers/{id}/keys | Admin | inventory counts and fictional key import |
| GET/POST/PUT /admin/home/… | Admin | ordered content management |
| GET /admin/orders | Admin | view order metadata; no raw keys required |

Sign-up, sign-in, session refresh and sign-out use Supabase Auth SDK; not duplicate password handling in Go. Admin privileges never granted by registration payload.

## Data shape
- ProductSummary: id, slug, title, kind, artwork_url, platform, region, from_price_cents nullable, reference_price_cents nullable, available.
- Offer: id, seller{id,name,rating_demo}, price_cents, available_quantity, currency EUR.
- Pagination: page, limit, total; stable deterministic sorting with tie-breaker ID. Allow sorts relevance, price_asc, price_desc, title and documented default. Search name partial/case-insensitive; typo tolerance where feasible; exact/partial ahead of fuzzy.
- Checkout quote totals item quantity × current price, no undisclosed fees. Changed price includes expected/current and offer ID; sold-out includes available quantity. Client displays explicit accept/requote.
- Checkout JSON: {"items":[{"offer_id":"...","quantity":1,"accepted_unit_price_cents":1299}],"payment_method":"simulated"}; header Idempotency-Key generated once per logical attempt. Use identical key/payload after timeout; new key only for genuinely changed/reconfirmed attempt. Client locks submit while in flight, server handles concurrency regardless.
- Successful checkout (201 initial; 200 replay): order_id, status, total_cents, currency. Navigate to protected order detail. Conflict codes PRICE_CHANGED, STOCK_UNAVAILABLE, CART_CHANGED, IDEMPOTENCY_CONFLICT; no side effects on failure. Server computes totals and compares snapshot, never trusts client value as authoritative.
- Admin create/update validated; public visibility controlled by active flags. Response contracts stabilized before frontend integration; record intentional breaking changes in DECISIONS.

## Catalog implementation (2026-12-17)
`GET /products` accepts `q`, `platform` and `region` slugs, `kind` (`game_key` or `gift_card`), integer `min_price_cents`/`max_price_cents`, `sort` (`relevance`, `price_asc`, `price_desc`, `title`), `page` (1–10000) and `limit` (1–100, default 12). Invalid or repeated parameters return 400 `INVALID_PARAMETERS`. The default is title order, or relevance when searching. Results contain ProductSummary objects and `meta: {page, limit, total}`; ties use title and ID. Search combines literal case-insensitive substring matching and trigram word similarity; fuzzy matches can include imperfect suggestions. Sold-out products have null prices and appear when no price range is supplied. Price ranges apply to the cheapest active seller's active offer with an unallocated key. `GET /facets` returns `data: {platforms: [{slug,label}], regions: [{slug,label}]}` based on active products.

## Product details and offers (2026-12-17)
`GET /products/{slug}` returns an active product with description and lowest in-stock active offer price, or 404 when missing or inactive. `GET /products/{slug}/offers` returns active sellers' active offers sorted by price and ID, including zero-stock offers. Available quantity counts unallocated keys; no key values are returned. The guest cart stores offer identifiers and quantities in the browser and reloads current price and stock from these endpoints; it does not reserve stock or create orders.

## Phase 5A cart and checkout review (2026-12-17)
All four endpoints require a verified Bearer token and return `Cache-Control: no-store`; the subject determines ownership. `GET /cart` returns an array of lines with offer/product/seller identifiers and names, quantity, `last_seen_price_cents`, current `price_cents`, `available_quantity` and active `available`. `PUT /cart/items/{offerId}` accepts `{"quantity":1,"seen_price_cents":1299}`; quantity 0 removes, and positive quantities must be 1–99 and currently in stock. The seen price is a comparison snapshot, never the source of totals. Existing line snapshots are retained on quantity updates.

`POST /cart/merge` accepts `{"operation_id":"uuid","items":[{"offer_id":"uuid","quantity":2,"seen_price_cents":1299}]}`. Operation IDs are scoped to the verified user; replaying the same payload returns the original array of `{offer_id,added,remaining}`, while reuse with a different payload returns 409. Each merge adds up to the lesser of available stock and the 99-unit cart limit; the caller retains remaining quantities. Current cart and merge operation are changed atomically. Legacy guest lines with no stored price use zero as an unknown snapshot and require price confirmation.

`POST /checkout/quote` accepts `{"accepted_prices":[{"offer_id":"uuid","price_cents":1299}]}`; the optional list represents the prices explicitly confirmed for that quote. It returns current lines with `price_changed`, `stock_unavailable`, integer `line_total_cents`, integer `subtotal_cents`, `currency` and `ready`. Any changed price or unavailable/insufficient line makes `ready` false. A repeated quote compares accepted prices against current server prices again. A quote does not persist acceptance, reserve stock, allocate keys, create an order or complete payment. Phase 5B must independently validate the final accepted snapshot and stock at checkout.

## Phase 5B purchasing (2026-12-17)

Authenticated routes use `Cache-Control: no-store`. POST /checkout uses the snapshot above, one nonempty Idempotency-Key up to 128 bytes and a 64 KiB JSON limit. Send the entire nonempty cart, distinct offer UUIDs, quantities 1–99 and positive accepted prices. Optional `simulate_failure: true` exercises a decline with no charge or persisted purchase. Only simulated payment is supported.

201 and replay 200 return `data: {order_id,status:"PAID",total_cents,currency:"EUR"}`. SHA-256 covers the parsed request sorted by normalized offer ID including the decline flag. A different valid payload for a committed actor/key returns 409 IDEMPOTENCY_CONFLICT. Failed transactions retain no claim. Other 409 codes include CART_CHANGED, PRICE_CHANGED, STOCK_UNAVAILABLE, PAYMENT_FAILED and TOTAL_TOO_LARGE. Invalid input returns 400, invalid authentication 401. On network failure or 503 retain the same key and payload. The cart page saves these in per-account sessionStorage before submission. A new review after definitive rejection starts a new attempt.

GET /orders returns newest first with `data` summaries (receipt fields plus created_at) and `meta` page, limit and total. Default page 1, limit 12, maxima 10000 and 100. GET /orders/{id} returns one summary with items containing offer_id, product_title, platform_label, region_label, seller_name, unit_price_cents, quantity and keys. Invalid, missing and other-owner IDs return 404. Only this detail response contains codes.


## Phase 6B admin API

All paths below start with `/api/v1/admin`. Go verifies the Supabase bearer token and looks up `public.profiles.role` on every request. Signed-in customers and users without a profile receive 403. Missing or invalid tokens receive 401. Responses carry `Cache-Control: no-store`. `GET /check` returns `data: {admin: true}` for authorized users.

| Path | Methods | Fields and behavior |
|---|---|---|
| `/overview` | GET | Counts for active products and sellers, all paid orders, plus available keys and low/out-of-stock offers among active products, sellers and offers. |
| `/classifications` | GET | Supported platforms and regions with IDs, slugs and labels, including values unused by active products. |
| `/products`, `/products/{id}` | GET list, POST create, PUT update | `slug`, `title`, `description`, `kind`, `platform_id`, `region_id`, nullable `artwork_url` and `reference_price_cents`, and `active`. The list includes platform and region labels. |
| `/sellers`, `/sellers/{id}` | GET list, POST create, PUT update | `display_name` and `active`. The list also includes read-only `rating_demo`. |
| `/offers`, `/offers/{id}` | GET list, POST create, PUT update | Create with `product_id`, `seller_id`, positive integer `price_cents` and `active`. Updates accept price and active status. The list includes product and seller names, eligibility and key counts. |
| `/offers/{id}/keys` | GET, POST | GET returns `available_quantity` and `allocated_quantity`. POST accepts `{keys: [...]}` and returns `{imported: n}`. One duplicate aborts the entire batch with 409. |
| `/orders` | GET | Latest first, 25 orders per page. Optional `page` from 1 to 10000 and `ref` for a case-insensitive UUID prefix. Includes ID, timestamp, status, currency, total and item snapshots with product, seller, quantity and unit cents. Returns pagination metadata. |
| `/home/banners`, `/home/banners/{id}` | GET list, POST create, PUT update | `title`, nullable `image_url`, `target_path`, nonnegative integer `sort_order` and `active`. The target accepts `/`, `/products` and `/products/{slug}`. |
| `/home/best-sellers`, `/home/deals` | GET | Lists product placements, including hidden placements and placements whose product is inactive. |
| `/home/{section}/{productId}` | PUT | Adds or updates the placement with `sort_order` and `active`. Section accepts `best-sellers` or `deals`. |

Collection endpoints other than orders return the complete administrative list for the demo catalog. Updates submit the editable fields as a single record. Creates return 201 with `data.id` and updates return 200 with `data.id`. Invalid JSON or unsupported fields return 400, invalid field values or references return 422, missing records return 404, and uniqueness conflicts return 409. Artwork accepts local image paths and HTTPS references that fit the storefront image fields. Inventory import accepts 1–200 fictional codes per request, trimmed and uppercased before validation. Each begins with `DEMO-`, consists of hyphen-separated alphanumeric segments and is at most 64 characters. Orders use existing purchase snapshots. Admin API responses omit raw key values and order owner identifiers.

## Phase 7C Deals filter

`GET /api/v1/products?deals=true` restricts results to products with a non-null current purchasable offer price strictly below the stored reference price. The filter composes with existing catalog filters and sorts. Values other than `true` or an omitted/empty parameter are rejected. Current price remains integer EUR cents. Isolated database integration verification remains pending.
