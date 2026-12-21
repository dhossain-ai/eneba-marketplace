# Cloudinary media management

Owner authorized implementation on 2026-12-21. Production deployment and database URL migration require separate approval.

## Configuration and upload

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` privately in `backend/.env` and, on approved deployment, Render's environment. Placeholders are in `.env.example` and names in `render.yaml`. Never use `NEXT_PUBLIC_` for these settings, paste secrets in chat, or commit environment files. No unsigned preset is needed. Go uses server-side Basic Authentication at the fixed HTTPS Upload API, supported by [Cloudinary's documentation](https://cloudinary.com/documentation/upload_images). Missing configuration returns 503 for uploads while preserving existing reads.

`POST /api/v1/admin/media/images` accepts multipart `file` and `kind=covers|banners`. The central admin guard runs first: guests receive 401 and customers 403. Go decodes JPEG, PNG or WebP content, caps files at 10 MiB and the whole request at 10 MiB plus 64 KiB, and rejects incomplete images, dimensions above 12,000 per side or above 25 megapixels. SVG/GIF and remote-URL uploads are rejected. The backend sets `keydistrict/covers` or `keydistrict/banners` and disables overwrite. No asset-delete endpoint exists.

Success is 201 with `data: {url, public_id, width, height}`. URLs must be HTTPS under this cloud's `res.cloudinary.com/.../image/upload/` path and fit the existing 500-character fields. Invalid requests return 400, invalid images/kinds 422, size violations 413, missing config 503 and sanitized provider failures 502. Credentials and raw provider details never enter responses. Provider calls time out after 60 seconds.

Product and banner editors show existing previews, file selection, upload progress, processing, errors and retry by reselection. Save is blocked while uploading. Successful upload populates the reference field; Save publishes through existing Go endpoints. Cancel leaves database references unchanged. Replacements create a new asset; old assets remain. Unpublished uploads may remain unused in Cloudinary; cleanup is manual and outside this task. Progress covers transfer to Go; processing covers Go-to-Cloudinary completion.

## Existing artwork migration

Run from `backend` with private environment configured:

```powershell
go run ./cmd/migrate-media
go run ./cmd/migrate-media -upload
```

Default mode only inventories references. `-upload` reads database references and uploads repository-owned flat `/covers/` and `/banners/` paths. It never writes the database. Existing trusted repository SVGs are allowed by this migration path; user uploads remain raster-only. Uploaded originals are fetched from the CDN and SHA-256 compared with local bytes. A private resumable manifest and guarded SQL are written to repo-root `.cache/cloudinary-migration.json` and `.cache/cloudinary-migration.json.sql`. Previously verified entries are reused; interrupted runs retain completed entries. Logos, icons, fallback-only assets and arbitrary remote references are excluded. Local files are never removed.

Review exact row IDs, old/new URLs, asset count, byte-verification results and cloud/environment before requesting owner approval. After approval, apply generated SQL through the trusted operator connection. Every update requires its exact prior reference; a stale reference aborts the transaction. Preserve the private manifest's old/new values for reversal using equivalent current-value guards. Do not blanket-update URL prefixes or rerun seed data. After approved deployment/migration, verify images on homepage/catalog/detail/admin at mobile and desktop widths and all affected CDN URLs. Keep local assets through acceptance.

The tool also generates `.cache/cloudinary-migration.json.rollback.sql`. It reverses only exact current Cloudinary references from the verified manifest; any later edit aborts the entire rollback. Forward and rollback scripts both need approval before production execution. Rollback restores local URLs without deleting Cloudinary or local files. Run after a successful forward migration only; a partially applied/stale manifest requires review, not unconditional restoration.

Browser fallback: when the desktop `node_repl`/computer-use runtime is unavailable, the owner retrieves the cloud name from Product Environment and key/secret from Settings → API Keys, following [Cloudinary's credential guide](https://cloudinary.com/documentation/finding_your_credentials_tutorial). Enter values directly in ignored `backend/.env`, retain all existing settings, and tell the agent only that configuration is complete. Do not send screenshots of revealed keys or paste values into conversation. Real verification remains blocked until this private setup is complete.

## Current evidence and limitations

Real-provider verification completed on 2026-12-21 after the owner privately populated ignored backend configuration. The actual Go upload endpoint, real Supabase sign-in/JWKS and isolated marketplace database verified guest 401, customer-role 403, admin 201, CDN 200, original-byte equality, product create/replace/public readback and banner save. The customer-role case mapped the approved hosted subject to customer only in the isolated database, then restored that isolated role. Existing production profiles were untouched.

All 14 product covers and 2 banners were uploaded and verified; forward/rollback scripts are prepared and successfully round-tripped against 16 isolated reference rows. A resumed migration run created no additional assets and preserved every delivery URL. Cloudinary's default delivery optimization converted WebP responses to JPEG despite retaining the original upload. Migration URLs now use `fl_original` to preserve exact bytes without changing account settings, as documented in [Cloudinary's optimization settings](https://cloudinary.com/documentation/optimize_by_default_settings). The initial hash mismatch correctly blocked plan preparation until addressed. Probe/QA assets remain in Cloudinary; no deletion was performed.

Read-only production recheck confirmed all 16 database references still equal their original values. No production URL changes or deployment occurred. The live production upload endpoint has not been deployed; real provider authorization was tested through the local Go server. Browser UI acceptance remains the earlier synthetic-response check. See MEDIA_MIGRATION_REVIEW for approval artifacts and rollback scope.
