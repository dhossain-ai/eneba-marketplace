package httpapi

import (
	"net/http/httptest"
	"testing"
)

func TestCatalogRejectsInvalidParameters(t *testing.T) {
	for _, query := range []string{"?deals=false", "?deals=1", "?limit=101", "?page=0", "?sort=bogus", "?kind=other", "?min_price_cents=20&max_price_cents=10", "?unknown=x", "?page=1&page=2"} {
		t.Run(query, func(t *testing.T) {
			w := httptest.NewRecorder()
			(API{}).catalog(w, httptest.NewRequest("GET", "/api/v1/products"+query, nil))
			if w.Code != 400 {
				t.Fatalf("got %d, want 400", w.Code)
			}
		})
	}
}
