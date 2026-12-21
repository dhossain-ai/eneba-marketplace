# Database — PostgreSQL logical contract

Media-selector refinement: no schema change. Selecting/uploading/importing yields a Cloudinary URL; existing product/banner Save writes it. Offers/inventory read `products.artwork_url`; admin order thumbnails join through the recorded offer to current product artwork. No duplicate uploads/columns or edits to immutable purchase snapshots. Removing a reference writes null and uses the existing local fallback; assets are retained.

Cloudinary (2026-12-21): existing `products.artwork_url` and `home_banners.image_url` hold public delivery URLs after admin Save. No schema migration or new media table is needed. `cmd/migrate-media` inventories old references, optionally uploads/verifies local files, and prepares exact-prior-value guarded SQL for approval; it never writes the database. See MEDIA. Production URL changes remain pending approval.

Working schema defaults, to implement in migrations and review before coding checkout. Use UUID IDs, UTC timestamptz, integer EUR cents (not floats), foreign keys, explicit constraints and indexes. Use precise names/types in generated migrations and keep this doc aligned. All prices are nonnegative; purchasable offers must have positive price. Snapshot purchase facts. Avoid hard delete for referenced catalog records.

| Table | Core fields / relationships |
|---|---|
| profiles | id = verified auth subject (FK auth.users where appropriate), display_name, server-managed role customer/admin, timestamps |
| platforms | id, unique slug, label (Steam included) |
| regions | id, unique slug, label |
| products | id, unique slug, title, description, kind game_key/gift_card, platform_id, region_id, artwork_url, reference_price_cents nullable, active, timestamps |
| sellers | id, display_name, rating_demo nullable (bounded), active |
| offers | id, product_id, seller_id, price_cents, active, timestamps; unique product/seller for simple scope |
| digital_keys | id, offer_id, unique demo_code, created_at, allocated_order_item_id nullable, allocated_at nullable; consistency CHECK and FK |
| carts | user_id unique, updated_at |
| cart_items | cart_id, offer_id, quantity positive bounded, last_seen_price_cents, unique(cart_id, offer_id) |
| orders | id, user_id, status PAID for successful simulated orders, total_cents, currency EUR, created_at |
| order_items | id, order_id, offer_id, product_title/platform/region/seller snapshots, unit_price_cents, quantity |
| checkout_requests | user_id, idempotency_key, request_hash, order_id nullable, created_at; unique(user_id,idempotency_key) |
| wishlist_items | user_id, product_id, unique pair, created_at |
| home_banners | id, title, image_url, link target, active, sort_order |
| home_section_products | section (best_sellers, deals), product_id, sort_order, active; unique(section,product_id) |

Use seller rating and product reference price only as seeded demo facts. Cheapest available active offer and per-offer stock derive from unallocated keys; no separately mutable stock counter. Discount = (reference-current)/reference only if reference>current and greater than zero; frontend may format rounded display, server supplies authoritative amounts. Catalog query must avoid N+1, offer price ranges based on purchasable offer semantics, region/platform filter indexed. Add indexes on product active/platform/region, offer product/active, unallocated keys by offer (partial), orders owner/date, items parent, headline search; choose PostgreSQL trigram extension/index if supported, fallback deterministic partial matching and document limitation. Never expose demo_code in public stock/admin listing or logs.

## Cart and checkout
Guest cart local storage: offer IDs, quantities and last seen prices only; scope signed-in cart to actor. On login merge guest and server quantities with bounded stock-aware validation; report rejected/adjusted quantities, clear guest cart only after successful merge (retry-safe merge via stable operation ID or replace/ack strategy). Signed-out view must not reveal previous user's cart/keys.

Checkout request carries explicit accepted items/quantities/prices and idempotency key (see API). In one DB transaction:
1. Claim unique actor/idempotency key, lock/resolve existing row. Same canonical request hash replays recorded order; different hash conflicts. Check replay before cart/state validation so a successful retry works after cart is cleared.
2. Lock relevant cart/offer rows and select only available keys, in deterministic offer/key order. Revalidate offer/product/seller active, authoritative price, requested quantity, accepted cart snapshot and sufficient available keys. Reject changes with structured conflict; no order or allocation on failure.
3. Insert order and immutable order items, allocate exactly quantity keys with conditional updates or locked rows; ensure affected count matches. Simulate success without external calls, then mark PAID and record request/order relationship in the same transaction. Clear only purchased cart lines consistently.
4. Commit then return order. On any failure rollback all effects; retry transaction only for bounded transient conflicts under same key. Concurrent requests must have no oversell, double allocation, partial order or duplicate successful checkout. Failed simulation must allocate nothing; user may retry explicitly.

Never release or alter keys in paid orders through admin. Inventory import accepts only scoped fictional demo keys with unique constraint and count feedback; only unallocated keys can be retired if feature implemented. Expose owner keys only via protected order detail; no raw identifiers in analytics. Keep DB role grants/auth constraints, migrations and seed isolated from live customer data. Seed re-run must be safe and not reset paid orders.

## Implemented foundation (2026-12-17)
The sole migration workflow is supabase/migrations with idempotent supabase/seed.sql. Public client grants are revoked and RLS enabled on marketplace tables. Runtime Go access currently requires a trusted direct/pooler PostgreSQL role; establish a dedicated least-privilege role before public release. Wishlist is optional and has no table in the foundation migration.

## Catalog search (2026-12-17)
Migration `20261217000200_catalog_search.sql` enables PostgreSQL `pg_trgm` and indexes product titles. Catalog search uses case-insensitive substring and trigram word similarity. Active products without a purchasable offer remain visible with null price unless a price range is specified. The additive seed includes fictional gift cards and an unavailable offer; its key inserts are scoped to named demo products and sellers.
Migration `20261217000300_catalog_demo_artwork.sql` updates only the five named fictional seed products when their previous demo artwork is unchanged. The linked development database has this migration; no reset was performed.

## Phase 5A cart merge persistence (2026-12-17)
Additive migration `20261217000500_cart_merge_requests.sql` adds owner/operation keyed records containing a request hash and original result. A merge creates/locks the owner's cart, applies stock-bounded quantities and writes its replay record in the same transaction. The per-cart row lock serializes concurrent merges and other cart writes for that owner. The guest keeps unresolved quantities and uses an owner-scoped pending operation ID until acknowledgement. This table has RLS enabled and grants revoked from public client roles. The quote reads current database prices and key-derived stock without changing inventory. Applied to the verified linked keydis development project on 2026-12-17. All five migration versions match. A read-only check verified the primary key, RLS and absence of direct client CRUD grants.

## Phase 5B transaction (2026-12-17)

The foundation already provides the necessary tables and constraints. Go uses one PostgreSQL READ COMMITTED transaction per purchase. A claim insert for an existing profile waits on the unique (user_id, idempotency_key) index. If a competitor committed, the next statement sees its paid order and checks the hash before touching the cart. Rollback releases the claim for another try.

The cart row FOR UPDATE serializes checkout with PUT and merge. Checkout locks the full line set in offer UUID order and holds shared locks on offers, sellers, products, platforms and regions to keep prices, eligibility and labels stable. Every offer and quantity must match. The database price must equal the accepted amount. Totals use 64-bit arithmetic with a guard for the existing integer total column.

PAID on the order records simulated success. Each snapshot stores title, platform, region, seller, quantity and unit cents. In offer order, each allocation selects unassigned keys by ascending key UUID with LIMIT and FOR UPDATE. A waiting buyer rechecks availability after the winner commits. Each conditional update must affect exactly the requested quantity. Only after all allocations does checkout delete the matching cart contents, verify the count and attach the order to the claim. Commit publishes everything together. A decline, shortage or statement error rolls back all writes. An uncertain commit requires the same request on retry.

The API exposes no paid-item edits. Order item snapshots are preserved by the write paths. Phase 6B also adds a database trigger that protects allocated key rows.


## Phase 6B administration

The admin API writes to the existing catalog and homepage tables. Platform and region are selected from existing reference rows. Seller ratings remain seeded demo data. An offer retains its original product and seller pair after creation. Product, seller, offer and homepage visibility use the existing active flags. Checkout continues to read the current eligibility, prices and stock and to write its existing purchase snapshots. Later catalog and offer edits preserve those snapshots.

The database-wide unique constraint on `digital_keys.demo_code` detects repeated codes within an import or across offers. Go normalizes and inserts the batch in one transaction. If a code conflicts, Go rolls back the batch and returns a duplicate error without the code. Counts come from key allocation state. Active offers with 1–4 available keys are low stock, and zero available keys means out of stock. Migration `20261218000100_protect_allocated_demo_keys.sql` allows initial allocation and rejects later row updates and deletes. The admin API exposes count-only inventory and no key mutation endpoints beyond import.

### Assign the first administrator

1. Obtain owner approval for one dedicated operator account and verify the target Supabase environment. The operator creates and confirms their account through the existing Supabase Auth flow. Public sign-up creates a customer account.
2. In the target project's Supabase Auth user list, independently verify the approved account's exact user UUID and confirmed email. Use the project's trusted SQL editor with an authorized database operator. Substitute the verified values in the single statement below. It changes only an exact, confirmed match. Confirm that the statement returns the expected UUID and role.

   ```sql
   insert into public.profiles (id, role)
   select id, 'admin'
   from auth.users
   where id = '<approved-auth-user-uuid>'::uuid
     and email = '<verified-operator-email>'
     and email_confirmed_at is not null
   on conflict (id) do update set role = excluded.role
   returning id, role;
   ```

3. Sign in as the operator and open `/admin`. Confirm a separate customer remains denied. To revoke access, a trusted operator can update that exact profile UUID to `customer` after verifying the account and environment. Go checks the stored role on subsequent requests.

Store any operator details privately. Apply the migration through normal environment review before enabling Phase 6B. The implementation and tests require no live role or inventory changes.
