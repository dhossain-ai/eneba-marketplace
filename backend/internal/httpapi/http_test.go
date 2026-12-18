package httpapi

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestHealthz(t *testing.T) {
	r := httptest.NewRecorder()
	(API{}).Handler().ServeHTTP(r, httptest.NewRequest("GET", "/healthz", nil))
	if r.Code != 200 || !strings.Contains(r.Body.String(), `"status":"ok"`) {
		t.Fatalf("unexpected response: %d %s", r.Code, r.Body.String())
	}
}

func TestCartRequiresAuthentication(t *testing.T) {
	for _, tc := range []struct{ method, path, body string }{
		{"GET", "/api/v1/orders", ""},
		{"GET", "/api/v1/orders/123", ""},
		{"GET", "/api/v1/cart", ""},
		{"PUT", "/api/v1/cart/items/00000000-0000-0000-0000-000000000001", `{"quantity":1,"seen_price_cents":100}`},
		{"POST", "/api/v1/cart/merge", `{}`},
		{"POST", "/api/v1/checkout", "{}"},
		{"POST", "/api/v1/checkout/quote", `{}`},
	} {
		t.Run(tc.method, func(t *testing.T) {
			w := httptest.NewRecorder()
			(API{}).Handler().ServeHTTP(w, httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body)))
			if w.Code != 401 || !strings.Contains(w.Body.String(), `"UNAUTHORIZED"`) || w.Header().Get("Cache-Control") != "no-store" {
				t.Fatalf("unexpected response: %d %s", w.Code, w.Body.String())
			}
		})
	}
}

func TestCartPreflightAllowsWrites(t *testing.T) {
	w := httptest.NewRecorder()
	r := httptest.NewRequest("OPTIONS", "/api/v1/cart/items/00000000-0000-0000-0000-000000000001", nil)
	r.Header.Set("Origin", "https://example.test")
	(API{Origin: "https://example.test"}).Handler().ServeHTTP(w, r)
	if !strings.Contains(w.Header().Get("Access-Control-Allow-Headers"), "Idempotency-Key") || w.Code != 204 || !strings.Contains(w.Header().Get("Access-Control-Allow-Methods"), "PUT") {
		t.Fatalf("unexpected preflight: %d %v", w.Code, w.Header())
	}
}

func TestCORSExplicitOrigins(t *testing.T) {
	api := API{Origin: "https://example.test, http://localhost:3000, *"}
	for _, tc := range []struct{ origin, want string }{
		{"https://example.test", "https://example.test"},
		{"http://localhost:3000", "http://localhost:3000"},
		{"https://evil.test", ""},
		{"*", ""},
	} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("OPTIONS", "/healthz", nil)
		r.Header.Set("Origin", tc.origin)
		api.Handler().ServeHTTP(w, r)
		if got := w.Header().Get("Access-Control-Allow-Origin"); got != tc.want {
			t.Errorf("origin %q: got %q, want %q", tc.origin, got, tc.want)
		}
		if got := w.Header().Get("Vary"); got != "Origin" {
			t.Errorf("origin %q: Vary = %q, want Origin", tc.origin, got)
		}
	}
}
