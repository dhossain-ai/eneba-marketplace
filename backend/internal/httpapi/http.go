package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"keydistrict/backend/internal/auth"
)

type API struct {
	DB     *pgxpool.Pool
	Auth   auth.Verifier
	Origin string
}

func write(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}
func (a API) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/orders", a.orders)
	mux.HandleFunc("GET /api/v1/orders/{id}", a.order)
	mux.HandleFunc("POST /api/v1/checkout", a.checkout)
	mux.HandleFunc("GET /api/v1/cart", a.getCart)
	mux.HandleFunc("POST /api/v1/cart/merge", a.mergeCart)
	mux.HandleFunc("POST /api/v1/checkout/quote", a.checkoutQuote)
	mux.HandleFunc("PUT /api/v1/cart/items/{offerId}", a.putCartItem)
	mux.HandleFunc("GET /api/v1/products", a.catalog)
	mux.HandleFunc("GET /api/v1/products/{slug}", a.product)
	mux.HandleFunc("GET /api/v1/products/{slug}/offers", a.offers)
	mux.HandleFunc("GET /api/v1/facets", a.facets)
	mux.HandleFunc("GET /api/v1/home/banners", a.homeBanners)
	mux.HandleFunc("GET /api/v1/home/best-sellers", a.homeProducts("best_sellers"))
	mux.HandleFunc("GET /api/v1/home/deals", a.homeProducts("deals"))
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { write(w, 200, map[string]string{"status": "ok"}) })
	mux.HandleFunc("GET /api/v1/foundation/product", func(w http.ResponseWriter, r *http.Request) {
		var slug, title string
		var price int
		err := a.DB.QueryRow(r.Context(), `select p.slug,p.title,min(o.price_cents) from public.products p join public.offers o on o.product_id=p.id and o.active join public.digital_keys k on k.offer_id=o.id and k.allocated_order_item_id is null where p.active group by p.id order by p.slug limit 1`).Scan(&slug, &title, &price)
		if err != nil {
			write(w, 503, map[string]any{"error": map[string]string{"code": "DATABASE_UNAVAILABLE", "message": "Product data is unavailable"}})
			return
		}
		write(w, 200, map[string]any{"data": map[string]any{"slug": slug, "title": title, "from_price_cents": price}})
	})
	mux.HandleFunc("GET /api/v1/me", func(w http.ResponseWriter, r *http.Request) {
		sub, err := a.Auth.Verify(r.Context(), r.Header.Get("Authorization"))
		if err != nil {
			write(w, 401, map[string]any{"error": map[string]string{"code": "UNAUTHORIZED", "message": "Valid sign-in required"}})
			return
		}
		var role string
		err = a.DB.QueryRow(r.Context(), `insert into public.profiles(id) values($1) on conflict(id) do update set id=excluded.id returning role`, sub).Scan(&role)
		if err != nil {
			write(w, 503, map[string]any{"error": map[string]string{"code": "DATABASE_UNAVAILABLE", "message": "Profile unavailable"}})
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		write(w, 200, map[string]any{"data": map[string]string{"id": sub, "role": role}})
	})
	mux.HandleFunc("GET /api/v1/admin/check", func(w http.ResponseWriter, r *http.Request) {
		sub, err := a.Auth.Verify(r.Context(), r.Header.Get("Authorization"))
		if err != nil {
			write(w, 401, map[string]any{"error": map[string]string{"code": "UNAUTHORIZED", "message": "Valid sign-in required"}})
			return
		}
		var role string
		err = a.DB.QueryRow(r.Context(), `select role from public.profiles where id=$1`, sub).Scan(&role)
		if err != nil || role != "admin" {
			write(w, 403, map[string]any{"error": map[string]string{"code": "FORBIDDEN", "message": "Admin role required"}})
			return
		}
		write(w, 200, map[string]any{"data": map[string]bool{"admin": true}})
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		for _, allowed := range strings.Split(a.Origin, ",") {
			allowed = strings.TrimSpace(allowed)
			if allowed == "" || allowed == "*" || !strings.EqualFold(r.Header.Get("Origin"), allowed) {
				continue
			}
			w.Header().Set("Access-Control-Allow-Origin", allowed)
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
			w.Header().Set("Access-Control-Allow-Methods", "GET, PUT, POST, OPTIONS")
			break
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(204)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
