# KeyDistrict

Independent gaming marketplace foundation for the Eneba Intern Assignment 2027. Simulated payments and fictional demonstration keys only.

## Prerequisites
Node.js 22+, npm, Go 1.25+, and a Supabase project. The Supabase CLI is used for migrations. The current development project reference is `mzdbwggbtricsghgyrgj`.

## Local configuration
Run `npm install --prefix frontend`. Copy `frontend/.env.example` to `frontend/.env.local` and set the project URL, **publishable** key and local Go API URL. Copy `backend/.env.example` to `backend/.env` and set the same project URL, `ALLOWED_ORIGIN=http://localhost:3000`, and `DATABASE_URL` from Supabase Dashboard → Connect → connection string. For Windows and Render, use the session pooler connection string if direct IPv6 is unavailable; append `sslmode=require`. URL-encode special characters in the database password. Keep both actual env files local and ignored by Git. Never use a service-role key in the frontend.

For Supabase email auth, set Site URL to `http://localhost:3000` and add `http://localhost:3000/**` to redirect URLs in Authentication → URL Configuration. Email confirmation may require checking the test mailbox before sign-in.

## Database
`supabase link --project-ref mzdbwggbtricsghgyrgj` links the existing development project. Inspect its identity and existing state before applying changes. `supabase db push --dry-run` previews migrations; `supabase db push --include-seed` applies the sole migration directory `supabase/migrations` and idempotent `supabase/seed.sql`. Use an isolated project for future migration tests before deploying to shared or production databases. Never reset existing data.

## Run
From `backend`, run `go run ./cmd/api`. From the repository root in another terminal, run `npm --prefix frontend run dev`. Open http://localhost:3000. The application includes the homepage, catalog, product details, cart, checkout and account pages. `/healthz` is public. The Go API requires a working database at startup.

## Checks
`npm --prefix frontend run lint`, `npm --prefix frontend run typecheck`, `npm --prefix frontend run build`; from `backend`: `gofmt -l cmd internal`, `go vet ./...`, `go test ./...`. `supabase migration list` and `supabase inspect db table-stats --linked` inspect remote migration and demo data state.

## Status
See [Progress](docs/PROGRESS.md). Live Go/database/frontend read and password sign-in/authenticated API access have been verified. Public email registration is blocked by the Supabase email send rate limit (HTTP 429); retry after the quota resets or configure a suitable test SMTP provider. The [public storefront](https://keydistrict.vercel.app) and [API health endpoint](https://keydistrict-api-4re1.onrender.com/healthz) are live. See [Deployment](docs/DEPLOYMENT.md) for hosting details and remaining checks.
