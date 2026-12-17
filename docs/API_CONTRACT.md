# API contract — Go REST JSON v1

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
| GET/POST/PATCH /admin/products, /admin/sellers, /admin/offers | Admin | list/create/update with IDs on PATCH; deactivate instead of destructive delete |
| GET/POST /admin/offers/{id}/keys | Admin | counts/masked listings, import demo keys; never list purchased raw codes |
| GET/PATCH /admin/home/{section} | Admin | ordered content management |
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
