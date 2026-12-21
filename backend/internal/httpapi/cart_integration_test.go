package httpapi

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"net/http/httptest"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"keydistrict/backend/internal/auth"
)

// Run only with an explicitly provisioned disposable database containing the migrations.
func TestCartIntegration(t *testing.T) {
	dsn := os.Getenv("KEYDISTRICT_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("isolated PostgreSQL URL not configured")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	const userA = "10000000-0000-0000-0000-000000000001"
	const userB = "10000000-0000-0000-0000-000000000002"
	const offer = "20000000-0000-0000-0000-000000000001"
	_, err = db.Exec(ctx, `insert into auth.users(id) values($1),($2); insert into public.platforms(id,slug,label) values('30000000-0000-0000-0000-000000000001','test-platform','Test'); insert into public.regions(id,slug,label) values('30000000-0000-0000-0000-000000000002','test-region','Test'); insert into public.products(id,slug,title,kind,platform_id,region_id) values('30000000-0000-0000-0000-000000000003','test-product','Test product','game_key','30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002'); insert into public.sellers(id,display_name) values('30000000-0000-0000-0000-000000000004','Test seller'); insert into public.offers(id,product_id,seller_id,price_cents) values($3,'30000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000004',1299); insert into public.digital_keys(offer_id,demo_code) select $3,'test-'||n from generate_series(1,8) n`, pgx.QueryExecModeSimpleProtocol, userA, userB, offer)
	if err != nil {
		t.Fatal(err)
	}
	handler, token := signedAPI(t, db)
	a, b := token(userA), token(userB)
	call := func(method, path, body, access string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, path, bytes.NewBufferString(body))
		r.Header.Set("Authorization", "Bearer "+access)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	merge := fmt.Sprintf(`{"operation_id":"40000000-0000-0000-0000-000000000001","items":[{"offer_id":"%s","quantity":2,"seen_price_cents":1299}]}`, offer)
	var wg sync.WaitGroup
	responses := make(chan int, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func() { defer wg.Done(); responses <- call("POST", "/api/v1/cart/merge", merge, a).Code }()
	}
	wg.Wait()
	close(responses)
	for status := range responses {
		if status != 200 {
			t.Fatalf("concurrent merge status %d", status)
		}
	}
	var count int
	err = db.QueryRow(ctx, `select quantity from public.cart_items ci join public.carts c on c.id=ci.cart_id where c.user_id=$1`, userA).Scan(&count)
	if err != nil || count != 2 {
		t.Fatalf("duplicate merge: %d %v", count, err)
	}
	existing := fmt.Sprintf(`{"operation_id":"40000000-0000-0000-0000-000000000002","items":[{"offer_id":"%s","quantity":3,"seen_price_cents":1299}]}`, offer)
	if w := call("POST", "/api/v1/cart/merge", existing, a); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	if w := call("GET", "/api/v1/cart", "", b); w.Code != 200 || w.Body.String() != "{\"data\":[]}\n" {
		t.Fatalf("isolation: %d %s", w.Code, w.Body.String())
	}
	quote := call("POST", "/api/v1/checkout/quote", `{}`, a)
	var q struct {
		Data struct {
			Subtotal int  `json:"subtotal_cents"`
			Ready    bool `json:"ready"`
		} `json:"data"`
	}
	if quote.Code != 200 || json.Unmarshal(quote.Body.Bytes(), &q) != nil || q.Data.Subtotal != 6495 || !q.Data.Ready {
		t.Fatalf("quote: %s", quote.Body.String())
	}
	_, err = db.Exec(ctx, `update public.offers set price_cents=1399 where id=$1`, offer)
	if err != nil {
		t.Fatal(err)
	}
	quote = call("POST", "/api/v1/checkout/quote", `{}`, a)
	json.Unmarshal(quote.Body.Bytes(), &q)
	if q.Data.Ready || q.Data.Subtotal != 6995 {
		t.Fatalf("changed quote: %s", quote.Body.String())
	}
	quote = call("POST", "/api/v1/checkout/quote", fmt.Sprintf(`{"accepted_prices":[{"offer_id":"%s","price_cents":1399}]}`, offer), a)
	json.Unmarshal(quote.Body.Bytes(), &q)
	if !q.Data.Ready {
		t.Fatalf("accepted quote: %s", quote.Body.String())
	}
	if w := call("PUT", "/api/v1/cart/items/"+offer, `{"quantity":9,"seen_price_cents":1399}`, a); w.Code != 409 {
		t.Fatalf("stock: %d", w.Code)
	}
	partial := fmt.Sprintf(`{"operation_id":"40000000-0000-0000-0000-000000000003","items":[{"offer_id":"%s","quantity":9,"seen_price_cents":1399}]}`, offer)
	pw := call("POST", "/api/v1/cart/merge", partial, a)
	if pw.Code != 200 || !bytes.Contains(pw.Body.Bytes(), []byte(`"added":3,"remaining":6`)) {
		t.Fatalf("partial stock merge: %d %s", pw.Code, pw.Body.String())
	}
	pw = call("POST", "/api/v1/cart/merge", partial, a)
	if pw.Code != 200 || !bytes.Contains(pw.Body.Bytes(), []byte(`"added":3,"remaining":6`)) {
		t.Fatalf("partial replay: %d %s", pw.Code, pw.Body.String())
	}
	conflict := fmt.Sprintf(`{"operation_id":"40000000-0000-0000-0000-000000000003","items":[{"offer_id":"%s","quantity":1,"seen_price_cents":1399}]}`, offer)
	if w := call("POST", "/api/v1/cart/merge", conflict, a); w.Code != 409 {
		t.Fatalf("idempotency conflict: %d", w.Code)
	}
	if w := call("PUT", "/api/v1/cart/items/"+offer, `{"quantity":100,"seen_price_cents":1399}`, a); w.Code != 400 {
		t.Fatalf("quantity validation: %d", w.Code)
	}
	if w := call("POST", "/api/v1/cart/merge", merge, b); w.Code != 200 {
		t.Fatalf("independent owner merge: %d %s", w.Code, w.Body.String())
	}
	if w := call("POST", "/api/v1/checkout/quote", fmt.Sprintf(`{"accepted_prices":[{"offer_id":"%s","price_cents":1299}]}`, offer), a); w.Code != 200 || !bytes.Contains(w.Body.Bytes(), []byte(`"ready":false`)) {
		t.Fatalf("stale acceptance: %d %s", w.Code, w.Body.String())
	}
	if _, err := db.Exec(ctx, `update public.sellers set active=false where id='30000000-0000-0000-0000-000000000004'`); err != nil {
		t.Fatal(err)
	}
	if w := call("POST", "/api/v1/checkout/quote", fmt.Sprintf(`{"accepted_prices":[{"offer_id":"%s","price_cents":1399}]}`, offer), a); w.Code != 200 || !bytes.Contains(w.Body.Bytes(), []byte(`"stock_unavailable":true`)) {
		t.Fatalf("inactive seller: %d %s", w.Code, w.Body.String())
	}
	var allocated int
	err = db.QueryRow(ctx, `select count(*) from public.digital_keys where allocated_order_item_id is not null`).Scan(&allocated)
	if err != nil || allocated != 0 {
		t.Fatalf("quote allocated stock: %d %v", allocated, err)
	}
}

func signedAPI(t *testing.T, db *pgxpool.Pool, configure ...func(*API)) (http.Handler, func(string) string) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	jwks := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"keys": []any{map[string]string{"kid": "test", "kty": "RSA", "n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes())}}})
	}))
	t.Cleanup(jwks.Close)
	v := auth.Verifier{Issuer: "test-issuer", Audience: "authenticated", JWKSURL: jwks.URL}
	api := API{DB: db, Auth: v}
	for _, apply := range configure {
		apply(&api)
	}
	handler := api.Handler()
	token := func(user string) string {
		tok := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.RegisteredClaims{Issuer: v.Issuer, Audience: jwt.ClaimStrings{v.Audience}, Subject: user, ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))})
		tok.Header["kid"] = "test"
		s, e := tok.SignedString(key)
		if e != nil {
			t.Fatal(e)
		}
		return s
	}
	return handler, token
}
