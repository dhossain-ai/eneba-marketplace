# KeyDistrict

An independent, Eneba-inspired digital gaming marketplace developed for the Eneba Intern Assignment 2027. It is not affiliated with Eneba. Simulated payments and fictional demonstration keys only.

## Local setup

Prerequisites: Node.js 22+ with npm, and Go 1.23+.

Install frontend dependencies with `npm install --prefix frontend`. Copy `frontend/.env.example` to `frontend/.env.local`; set `NEXT_PUBLIC_API_BASE_URL` to the backend URL (default `http://localhost:8080`). The backend reads `PORT` (default `8080`).

Start the API in one terminal with `cd backend; go run ./cmd/api`. Start the frontend in another with `npm --prefix frontend run dev`. Open http://localhost:3000; the temporary page reports backend health status.

Checks: `npm --prefix frontend run lint`, `npm --prefix frontend run typecheck`, `npm --prefix frontend run build`; backend: `cd backend; gofmt -w cmd internal; go vet ./...; go test ./...`.

See [Progress](docs/PROGRESS.md) and [documentation index](docs/ai-history/README.md).
