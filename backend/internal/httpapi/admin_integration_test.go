package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/png"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestAdminIntegration(t *testing.T) {
	dsn := os.Getenv("KEYDISTRICT_ADMIN_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires separate disposable PostgreSQL database for admin mutations")
	}
	if dsn == os.Getenv("KEYDISTRICT_TEST_DATABASE_URL") {
		t.Fatal("admin tests require a separate disposable database")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	_, err = db.Exec(ctx, `insert into auth.users(id) values
		('70000000-0000-0000-0000-000000000001'),('70000000-0000-0000-0000-000000000002'),
		('70000000-0000-0000-0000-000000000003');
		insert into public.profiles(id,role) values
		('70000000-0000-0000-0000-000000000001','admin'),
		('70000000-0000-0000-0000-000000000002','customer');
		insert into public.platforms(id,slug,label) values('71000000-0000-0000-0000-000000000001','steam','Steam');
		insert into public.regions(id,slug,label) values('72000000-0000-0000-0000-000000000001','global','Global')`)
	if err != nil {
		t.Fatal(err)
	}

	handler, token := signedAPI(t, db, func(a *API) { a.Media = testMedia() })
	admin := token("70000000-0000-0000-0000-000000000001")
	customer := token("70000000-0000-0000-0000-000000000002")
	newUser := token("70000000-0000-0000-0000-000000000003")
	call := func(actor, method, path, body string, status int, contains string) string {
		t.Helper()
		r := httptest.NewRequest(method, "/api/v1"+path, strings.NewReader(body))
		if actor != "" {
			r.Header.Set("Authorization", "Bearer "+actor)
		}
		r.Header.Set("Origin", "http://localhost:3000")
		r.Header.Set("Idempotency-Key", "admin-integration-purchase")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		result := w.Body.String()
		if w.Code != status || !strings.Contains(result, contains) {
			t.Fatalf("%s %s: expected %d and %q, got %d: %s", method, path, status, contains, w.Code, result)
		}
		if strings.HasPrefix(path, "/admin/") {
			if w.Header().Get("Cache-Control") != "no-store" {
				t.Fatal("missing admin no-store header")
			}
			for _, private := range []string{"DEMO-ADMIN-", "demo_code", "user_id", "email"} {
				if strings.Contains(result, private) {
					t.Fatalf("admin response contains private field or key: %s", private)
				}
			}
		}
		return result
	}
	idFrom := func(body string) string {
		t.Helper()
		var result struct{ Data struct{ ID string } }
		if err := json.Unmarshal([]byte(body), &result); err != nil || !cartUUID.MatchString(result.Data.ID) {
			t.Fatalf("missing ID: %v", err)
		}
		return result.Data.ID
	}

	for _, route := range [][2]string{
		{"POST", "/admin/media/images"},
		{"GET", "/admin/media/images"}, {"POST", "/admin/media/import"},
		{"GET", "/admin/check"}, {"GET", "/admin/overview"}, {"GET", "/admin/classifications"},
		{"GET", "/admin/products"}, {"POST", "/admin/products"}, {"PUT", "/admin/products/example"},
		{"GET", "/admin/sellers"}, {"POST", "/admin/sellers"}, {"PUT", "/admin/sellers/example"},
		{"GET", "/admin/offers"}, {"POST", "/admin/offers"}, {"PUT", "/admin/offers/example"},
		{"GET", "/admin/offers/example/keys"}, {"POST", "/admin/offers/example/keys"}, {"GET", "/admin/orders"},
		{"GET", "/admin/home/banners"}, {"POST", "/admin/home/banners"}, {"PUT", "/admin/home/banners/example"},
		{"GET", "/admin/home/deals"}, {"PUT", "/admin/home/deals/example"},
	} {
		call("", route[0], route[1], "", 401, "UNAUTHORIZED")
		call(customer, route[0], route[1], "", 403, "FORBIDDEN")
	}
	call("invalid-token", "GET", "/admin/overview", "", 401, "UNAUTHORIZED")
	call(newUser, "GET", "/admin/check", "", 403, "FORBIDDEN")
	call(newUser, "GET", "/me", "", 200, `"role":"customer"`)
	call(admin, "GET", "/admin/check", "", 200, `"admin":true`)
	call(admin, "GET", "/admin/classifications", "", 200, "Steam")
	call(admin, "GET", "/admin/media/images", "", 200, "keydistrict/covers/library")
	call(admin, "POST", "/admin/media/import", `{"url":"https://127.0.0.1/image.png","kind":"covers"}`, 422, "IMPORT_FAILED")
	if source := os.Getenv("KEYDISTRICT_MEDIA_IMPORT_SOURCE_URL"); source != "" {
		payload, _ := json.Marshal(map[string]string{"url": source, "kind": "covers"})
		call(admin, "POST", "/admin/media/import", string(payload), 201, "public_id")
	}
	upload := func(kind string) string {
		var b bytes.Buffer
		_ = png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 2, 2)))
		r := imageRequest(b.Bytes(), kind)
		r.Header.Set("Authorization", "Bearer "+admin)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != 201 {
			t.Fatalf("guarded upload failed: %d", w.Code)
		}
		var result struct {
			Data struct {
				URL string `json:"url"`
			}
		}
		if json.Unmarshal(w.Body.Bytes(), &result) != nil || result.Data.URL == "" {
			t.Fatal("missing uploaded URL")
		}
		return result.Data.URL
	}
	coverURL := upload("covers")

	_, err = db.Exec(ctx, "set role authenticated; update public.profiles set role='admin'")
	var dbErr *pgconn.PgError
	if !errors.As(err, &dbErr) || dbErr.Code != "42501" {
		t.Fatalf("public client was not denied profile updates: %v", err)
	}

	const product = `{"slug":"admin-demo","title":"Admin Demo Game","description":"Original description","kind":"game_key","platform_id":"71000000-0000-0000-0000-000000000001","region_id":"72000000-0000-0000-0000-000000000001","artwork_url":"/covers/catalog-demo.svg","reference_price_cents":1999,"active":true}`
	call(admin, "POST", "/admin/products", "null", 400, "INVALID_REQUEST")
	call(admin, "POST", "/admin/products", product+" {}", 400, "INVALID_REQUEST")
	call(admin, "POST", "/admin/products", strings.Replace(product, "/covers/catalog-demo.svg", "//bad.invalid/x", 1), 422, "INVALID_INPUT")
	call(admin, "POST", "/admin/products", strings.Replace(product, "71000000", "73000000", 1), 422, "INVALID_INPUT")
	productID := idFrom(call(admin, "POST", "/admin/products", strings.Replace(product, "/covers/catalog-demo.svg", coverURL, 1), 201, "id"))
	call("", "GET", "/products/admin-demo", "", 200, coverURL)
	call(admin, "POST", "/admin/products", product, 409, "DUPLICATE")
	call(admin, "PUT", "/admin/products/"+productID, strings.Replace(product, "admin-demo", "changed-slug", 1), 404, "NOT_FOUND")
	call("", "GET", "/products/admin-demo", "", 200, "Original description")
	call(admin, "PUT", "/admin/products/"+productID, strings.Replace(product, "Original description", "Edited description", 1), 200, productID)
	call("", "GET", "/products/admin-demo", "", 200, "Edited description")
	replacementURL := upload("covers")
	if replacementURL == coverURL {
		t.Fatal("replacement reused original upload")
	}
	call(admin, "PUT", "/admin/products/"+productID, strings.Replace(product, "/covers/catalog-demo.svg", replacementURL, 1), 200, productID)
	call("", "GET", "/products/admin-demo", "", 200, replacementURL)

	call(admin, "POST", "/admin/sellers", `{"display_name":" ","active":true}`, 422, "INVALID_INPUT")
	call(admin, "POST", "/admin/sellers", `{"display_name":"Seller","active":true,"role":"admin"}`, 400, "INVALID_REQUEST")
	sellerID := idFrom(call(admin, "POST", "/admin/sellers", `{"display_name":"Original seller","active":true}`, 201, "id"))
	call(admin, "PUT", "/admin/sellers/"+sellerID, `{"display_name":"Demo seller","active":true}`, 200, sellerID)
	call(admin, "GET", "/admin/sellers", "", 200, "Demo seller")

	offerBody := fmt.Sprintf(`{"product_id":"%s","seller_id":"%s","price_cents":1200,"active":true}`, productID, sellerID)
	offerID := idFrom(call(admin, "POST", "/admin/offers", offerBody, 201, "id"))
	call(admin, "POST", "/admin/offers", offerBody, 409, "DUPLICATE")
	offerPath := "/admin/offers/" + offerID
	call(admin, "PUT", offerPath, `{"price_cents":0,"active":true}`, 422, "INVALID_INPUT")
	call(admin, "PUT", offerPath, `{"price_cents":9.99,"active":true}`, 400, "INVALID_REQUEST")
	call(admin, "PUT", offerPath, `{"price_cents":1450,"active":true}`, 200, offerID)
	call(admin, "GET", "/admin/offers", "", 200, `"price_cents":1450`)
	call(admin, "GET", "/admin/offers", "", 200, replacementURL)
	call(admin, "GET", "/admin/overview", "", 200, `"out_of_stock_offers":1`)

	keysPath := offerPath + "/keys"
	call(admin, "POST", keysPath, `{"keys":["NOT-A-DEMO-KEY"]}`, 422, "INVALID_INPUT")
	call(admin, "POST", keysPath, `{"keys":["DEMO-ADMIN-FIRST","demo-admin-first"]}`, 409, "DUPLICATE")
	call(admin, "GET", keysPath, "", 200, `"available_quantity":0`)
	call(admin, "POST", keysPath, `{"keys":["demo-admin-first"]}`, 201, `"imported":1`)
	call(admin, "POST", keysPath, `{"keys":["DEMO-ADMIN-SECOND","DEMO-ADMIN-FIRST"]}`, 409, "DUPLICATE")
	call(admin, "GET", keysPath, "", 200, `"available_quantity":1`)
	call(admin, "GET", "/admin/overview", "", 200, `"low_stock_offers":1`)

	banner := `{"title":"Admin Promo","image_url":"/banners/nebula.svg","target_path":"/products/admin-demo","sort_order":3,"active":true}`
	banner = strings.Replace(banner, "/banners/nebula.svg", upload("banners"), 1)
	call(admin, "POST", "/admin/home/banners", strings.Replace(banner, "/products/admin-demo", "//bad.invalid", 1), 422, "INVALID_INPUT")
	bannerID := idFrom(call(admin, "POST", "/admin/home/banners", banner, 201, "id"))
	call(admin, "POST", "/admin/home/banners", strings.Replace(strings.Replace(banner, "Admin Promo", "Lead Promo", 1), `"sort_order":3`, `"sort_order":0`, 1), 201, "id")
	publicBanners := call("", "GET", "/home/banners", "", 200, "Admin Promo")
	if strings.Index(publicBanners, "Lead Promo") >= strings.Index(publicBanners, "Admin Promo") || !strings.Contains(publicBanners, "Lead Promo") {
		t.Fatal("public banners out of order")
	}
	call(admin, "PUT", "/admin/home/banners/"+bannerID, strings.Replace(banner, "true", "false", 1), 200, bannerID)
	if strings.Contains(call("", "GET", "/home/banners", "", 200, "Lead Promo"), "Admin Promo") {
		t.Fatal("hidden banner is visible")
	}
	for _, section := range []string{"best-sellers", "deals"} {
		path := "/admin/home/" + section
		call(admin, "PUT", path+"/"+productID, `{"sort_order":4,"active":true}`, 200, productID)
		call(admin, "GET", path, "", 200, `"sort_order":4`)
		call("", "GET", "/home/"+section, "", 200, `"from_price_cents":1450`)
		call(admin, "PUT", path+"/"+productID, `{"sort_order":1,"active":false}`, 200, productID)
		call("", "GET", "/home/"+section, "", 200, `"data":[]`)
	}

	call(customer, "PUT", "/cart/items/"+offerID, `{"quantity":1,"seen_price_cents":1450}`, 200, offerID)
	purchase := fmt.Sprintf(`{"payment_method":"simulated","items":[{"offer_id":"%s","quantity":1,"accepted_unit_price_cents":1450}]}`, offerID)
	var receipt struct {
		Data struct {
			OrderID string `json:"order_id"`
		}
	}
	err = json.Unmarshal([]byte(call(customer, "POST", "/checkout", purchase, 201, `"total_cents":1450`)), &receipt)
	if err != nil || !cartUUID.MatchString(receipt.Data.OrderID) {
		t.Fatal("missing receipt ID")
	}
	orderPath := "/orders/" + receipt.Data.OrderID
	history := call(customer, "GET", orderPath, "", 200, "DEMO-ADMIN-FIRST")
	call(admin, "GET", "/admin/orders", "", 200, replacementURL)
	call(newUser, "GET", orderPath, "", 404, "NOT_FOUND")
	call(admin, "GET", orderPath, "", 404, "NOT_FOUND")
	call(admin, "GET", keysPath, "", 200, `"allocated_quantity":1`)
	call(admin, "DELETE", keysPath, "", 405, "")
	call(admin, "PUT", keysPath, `{"keys":[]}`, 405, "")
	call(admin, "POST", keysPath, `{"keys":["DEMO-ADMIN-FIRST"]}`, 409, "DUPLICATE")
	for _, statement := range []string{
		"update public.digital_keys set demo_code='DEMO-REPLACEMENT' where allocated_order_item_id is not null",
		"update public.digital_keys set allocated_order_item_id=null,allocated_at=null where allocated_order_item_id is not null",
		"delete from public.digital_keys where allocated_order_item_id is not null",
	} {
		_, err = db.Exec(ctx, statement)
		if !errors.As(err, &dbErr) || dbErr.Code != "23514" {
			t.Fatalf("allocated key change was not blocked: %v", err)
		}
	}

	call(admin, "PUT", "/admin/products/"+productID, strings.ReplaceAll(strings.Replace(product, "Admin Demo Game", "Renamed Game", 1), "true", "false"), 200, productID)
	call(admin, "PUT", "/admin/sellers/"+sellerID, `{"display_name":"Renamed Seller","active":false}`, 200, sellerID)
	call(admin, "PUT", offerPath, `{"price_cents":9999,"active":false}`, 200, offerID)
	call("", "GET", "/products/admin-demo", "", 404, "")
	call(admin, "GET", "/admin/orders?ref=not-a-reference", "", 400, "INVALID_PARAMETERS")
	call(admin, "GET", "/admin/orders?unknown=1", "", 400, "INVALID_PARAMETERS")
	call(admin, "PUT", "/admin/orders", "{}", 405, "")
	call(admin, "GET", "/admin/orders?page=2", "", 200, `"total":1`)
	listing := call(admin, "GET", "/admin/orders?ref="+receipt.Data.OrderID[:8], "", 200, "Demo seller")
	if !strings.Contains(listing, "Admin Demo Game") || !strings.Contains(listing, `"total_cents":1450`) {
		t.Fatal("order did not retain original product and price")
	}
	if current := call(customer, "GET", orderPath, "", 200, "DEMO-ADMIN-FIRST"); current != history {
		t.Fatal("customer receipt changed after admin edits")
	}
	call(customer, "GET", "/orders", "", 200, receipt.Data.OrderID)
	call(admin, "GET", "/admin/overview", "", 200, `"paid_orders":1`)
	if _, err := db.Exec(ctx, "update public.profiles set role='customer' where id='70000000-0000-0000-0000-000000000001'"); err != nil {
		t.Fatal(err)
	}
	call(admin, "GET", "/admin/check", "", 403, "FORBIDDEN")
}
