package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestCheckoutIntegration(t *testing.T) {
	dsn := os.Getenv("KEYDISTRICT_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable PostgreSQL")
	}
	ctx := context.Background()
	db, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	exec := func(sql string) {
		t.Helper()
		if _, err := db.Exec(ctx, sql); err != nil {
			t.Fatal(err)
		}
	}
	exec(`insert into auth.users(id) values ('50000000-0000-0000-0000-000000000001'),('50000000-0000-0000-0000-000000000002');
 insert into platforms(slug,label) values('pay','Platform');
 insert into regions(slug,label) values('pay','Region');
 insert into sellers(display_name) values('Original');
 insert into products(title,slug,kind,platform_id,region_id)
 select 'Game '||n,'pay'||n,'game_key',p.id,r.id from platforms p,regions r,generate_series(1,2)n where p.slug='pay' and r.slug='pay';
 insert into offers(id,product_id,seller_id,price_cents)
 select ('60000000-0000-0000-0000-00000000000'||n)::uuid,p.id,s.id,101*n from products p,sellers s,generate_series(1,2)n where p.slug='pay'||n and s.display_name='Original';
 insert into digital_keys(offer_id,demo_code) select id,'fixture-'||price_cents||'-'||n from offers,generate_series(1,4)n where id::text like '60000000-%' and (price_cents=101 or n=1)`)
	handler, token := signedAPI(t, db)
	a, b := token("50000000-0000-0000-0000-000000000001"), token("50000000-0000-0000-0000-000000000002")
	call := func(actor, method, path, key, body string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, "/api/v1/"+path, strings.NewReader(body))
		r.Header.Set("Authorization", "Bearer "+actor)
		r.Header.Set("Idempotency-Key", key)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Header().Get("Cache-Control") != "no-store" {
			t.Error("missing no-store")
		}
		if !strings.HasPrefix(path, "orders/") && strings.Contains(w.Body.String(), "fixture-") {
			t.Error("key leak")
		}
		return w
	}
	check := func(w *httptest.ResponseRecorder, status int, contains string) {
		t.Helper()
		if w.Code != status || !strings.Contains(w.Body.String(), contains) {
			t.Fatalf("expected %d containing %q, got status %d", status, contains, w.Code)
		}
	}
	state := func(orders, items, keys, cart int) {
		t.Helper()
		var ok bool
		err := db.QueryRow(ctx, `select
 (select count(*) from orders where status='PAID')=$1 and
 (select count(*) from checkout_requests where order_id is not null)=$1 and
 (select count(*) from checkout_requests)=$1 and
 (select count(*) from order_items)=$2 and
 (select count(distinct demo_code) from digital_keys where allocated_order_item_id is not null)=$3 and
 (select coalesce(sum(quantity),0) from cart_items where offer_id::text like '60000000-%')=$4 and
 not exists(select from order_items i where quantity<>(select count(*) from digital_keys k where k.allocated_order_item_id=i.id and k.offer_id=i.offer_id)) and
 not exists(select from orders o where total_cents<>(select sum(quantity*unit_price_cents) from order_items where order_id=o.id))`, orders, items, keys, cart).Scan(&ok)
		if err != nil || !ok {
			t.Fatalf("DB invariant failed at %d orders: %v", orders, err)
		}
	}
	put := func(actor string, n, q int) {
		check(call(actor, "PUT", fmt.Sprintf("cart/items/60000000-0000-0000-0000-00000000000%d", n), "", fmt.Sprintf(`{"quantity":%d,"seen_price_cents":%d}`, q, 101*n)), 200, "data")
	}
	put(a, 1, 2)
	put(a, 2, 1)
	check(call(a, "POST", "checkout/quote", "", "{}"), 200, `"ready":true`)
	const first = `{"offer_id":"60000000-0000-0000-0000-000000000001","quantity":1,"accepted_unit_price_cents":101}`
	const second = `{"offer_id":"60000000-0000-0000-0000-000000000002","quantity":1,"accepted_unit_price_cents":202}`
	const single = `{"payment_method":"simulated","items":[` + first + `]}`
	multi := strings.Replace(single, "1,\"accepted", "2,\"accepted", 1)
	multi = strings.Replace(multi, "]", ","+second+"]", 1)
	pay := func(actor, key, body string) *httptest.ResponseRecorder {
		return call(actor, "POST", "checkout", key, body)
	}
	check(pay(a, "", multi), 400, "INVALID_REQUEST")
	check(pay(a, "changed", single), 409, "CART_CHANGED")
	check(pay(a, "fail", strings.Replace(multi, "{", `{"simulate_failure":true,`, 1)), 409, "PAYMENT_FAILED")
	exec("update offers set price_cents=105 where price_cents=101")
	check(pay(a, "price", multi), 409, "PRICE_CHANGED")
	exec("update offers set price_cents=101 where price_cents=105")
	for _, table := range []string{"sellers", "products", "offers"} {
		where := map[string]string{"sellers": "display_name='Original'", "products": "slug='pay1'", "offers": "price_cents=101"}[table]
		exec("update " + table + " set active=false where " + where)
		check(pay(a, table, multi), 409, "STOCK_UNAVAILABLE")
		exec("update " + table + " set active=true where " + where)
	}
	// Force a late error after allocation and cart deletion.
	exec(`alter table checkout_requests add constraint forced_failure check(idempotency_key!='late' or order_id is null)`)
	check(pay(a, "late", multi), 503, "CHECKOUT_UNAVAILABLE")
	state(0, 0, 0, 3)
	race := func(actor, key, other, otherKey, body string, expected int) {
		t.Helper()
		ch := make(chan *httptest.ResponseRecorder, 2)
		go func() { ch <- pay(actor, key, body) }()
		go func() { ch <- pay(other, otherKey, body) }()
		x, y := <-ch, <-ch
		if y.Code == 201 {
			x, y = y, x
		}
		check(x, 201, "PAID")
		check(y, expected, "")
		if expected == 200 && x.Body.String() != y.Body.String() {
			t.Fatal("different receipts")
		}
	}
	race(a, "buy", a, "buy", multi, 200)
	state(1, 2, 3, 0)
	// Recover without retaining either initial response.
	w := pay(a, "buy", multi)
	check(w, 200, `"total_cents":404`)
	var response struct{ Data receipt }
	if json.Unmarshal(w.Body.Bytes(), &response) != nil || response.Data.ID == "" {
		t.Fatal("missing order")
	}
	id := response.Data.ID
	check(pay(a, "buy", single), 409, "IDEMPOTENCY_CONFLICT")
	check(call(b, "GET", "orders/"+id, "", ""), 404, "NOT_FOUND")
	check(call(b, "GET", "orders", "", ""), 200, `"total":0`)
	check(call(a, "GET", "orders?limit=1", "", ""), 200, id)
	exec(`update products set title='Edited' where slug='pay2';update offers set price_cents=999 where price_cents=202;update sellers set display_name='Edited' where display_name='Original'`)
	detail := call(a, "GET", "orders/"+id, "", "")
	for _, s := range []string{"Game 2", "Original", `"unit_price_cents":202`} {
		check(detail, 200, s)
	}
	if strings.Count(detail.Body.String(), "fixture-") != 3 {
		t.Fatal("delivery count")
	}
	put(a, 1, 1)
	race(a, "one", a, "two", single, 409)
	state(2, 3, 4, 0)
	put(a, 1, 1)
	put(b, 1, 1)
	race(a, "last", b, "last", single, 409)
	state(3, 4, 5, 1)
	var loser string
	if db.QueryRow(ctx, `select c.user_id::text from carts c join cart_items i on c.id=i.cart_id where i.offer_id::text like '60000000-%'`).Scan(&loser) != nil {
		t.Fatal("lost cart")
	}
	actor := a
	if strings.HasSuffix(loser, "2") {
		actor = b
	}
	check(pay(actor, "empty", single), 409, "STOCK_UNAVAILABLE")
	state(3, 4, 5, 1)
}
