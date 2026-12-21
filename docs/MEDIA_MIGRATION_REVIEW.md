# Cloudinary production migration review — 2026-12-21

Status: **owner-approved, applied and verified on 2026-12-21**, after application `96a3538` deployed successfully. Exactly 14 product and 2 banner URLs changed; every other field on these rows matches the private preflight backup. All 16 CDN originals match their local hashes; all local files remain available. The forward/rollback artifacts and hashes below remain the approved bundle. A read-only post-acceptance recheck passed. Rollback remains available under its exact-current-value guards.

Scope: replace only `artwork_url` on 14 existing products and `image_url` on 2 existing homepage banners. No schema, identity, role, order, inventory, logo, icon or fallback changes. Existing local files remain available. Target is the existing linked Supabase project `mzdbwggbtricsghgyrgj` using the current private backend connection.

Private local artifacts (Git-ignored, no credentials):

| Artifact | Repository-relative path |
|---|---|
| Verified source/target URLs, row IDs and local SHA-256 | `.cache/cloudinary-migration.json` |
| Forward transaction | `.cache/cloudinary-migration.json.sql` |
| Rollback transaction | `.cache/cloudinary-migration.json.rollback.sql` |

Forward SQL SHA-256: `820BAD404C403AA2641B75C2303309DE7968F1DF8AF3DC6A478DC9D0A89A3BAC`.

Rollback SQL SHA-256: `84C21CD387B08060CB62158E300BA471545AAAA59C813C26B9C2CDA680C3CCE6`.

Verification: all 16 uploads delivered original bytes matching the local hashes. Delivery URLs include `fl_original`, avoiding account-default optimization changing byte content. A resumed run preserved all URLs and the provider asset count. The exact generated forward SQL and rollback SQL executed successfully against isolated tables containing the 16 original ID/reference pairs. Generic tests also confirmed that a stale value aborts the entire forward/rollback transaction. Full Go tests with fresh isolated databases and Go vet passed. Read-only production check found all 16 references still unchanged.

After explicit owner approval, recheck the project/connection, artifact hashes and original reference matches, then apply only the forward transaction through the trusted operator connection. Stop on any failure; do not remove its guards. Verify homepage banners, catalog covers, product detail and admin previews at mobile/desktop widths, and repeat CDN checks. The current storefront already supports external HTTPS references; publishing the new upload UI/backend is a separate deployment action requiring approval.

Rollback, also subject to approval: use the prepared rollback transaction to restore each exact original local URL only while its current reference matches the prepared Cloudinary URL. A later edit aborts the whole rollback and requires review. This restores references only and deletes neither local nor Cloudinary assets. Retain the manifest and both SQL files privately through acceptance. Extra probe/QA Cloudinary uploads remain intentionally retained; cleanup is not authorized.
