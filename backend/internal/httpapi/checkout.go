package httpapi

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"sort"
	"strings"

	"github.com/jackc/pgx/v5"
)

type acceptedItem struct {
	Offer    string `json:"offer_id"`
	Quantity int    `json:"quantity"`
	Price    int64  `json:"accepted_unit_price_cents"`
}
type purchase struct {
	Items  []acceptedItem `json:"items"`
	Method string         `json:"payment_method"`
	Fail   bool           `json:"simulate_failure"`
}
type receipt struct {
	ID       string `json:"order_id"`
	Status   string `json:"status"`
	Total    int64  `json:"total_cents"`
	Currency string `json:"currency"`
}

func (p purchase) valid() bool {
	if p.Method != "simulated" || len(p.Items) == 0 {
		return false
	}
	for i := range p.Items {
		p.Items[i].Offer = strings.ToLower(p.Items[i].Offer)
	}
	sort.Slice(p.Items, func(i, j int) bool { return p.Items[i].Offer < p.Items[j].Offer })
	for i, l := range p.Items {
		if !cartUUID.MatchString(l.Offer) || l.Quantity < 1 || l.Quantity > 99 || l.Price < 1 || (i > 0 && p.Items[i-1].Offer == l.Offer) {
			return false
		}
	}
	return true
}

var conflicts = map[string]string{
	"CART_CHANGED":         "Cart changed. Review your cart again.",
	"PRICE_CHANGED":        "Price changed. Review the current prices before paying.",
	"STOCK_UNAVAILABLE":    "Insufficient stock or inactive offer. Update your cart.",
	"PAYMENT_FAILED":       "Simulated payment declined. Your cart is unchanged.",
	"IDEMPOTENCY_CONFLICT": "Purchase reference already used for a different request. Check your orders.",
	"TOTAL_TOO_LARGE":      "Total exceeds the order limit. Reduce your cart.",
}

func (a API) checkout(w http.ResponseWriter, r *http.Request) {
	user, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	key := r.Header.Get("Idempotency-Key")
	var p purchase
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
	dec.DisallowUnknownFields()
	if len(r.Header.Values("Idempotency-Key")) != 1 || key == "" || len(key) > 128 || strings.TrimSpace(key) != key || dec.Decode(&p) != nil || dec.Decode(new(any)) != io.EOF || !p.valid() {
		cartError(w, 400, "INVALID_REQUEST", "Provide a purchase reference and valid simulated checkout items")
		return
	}
	result, replay, code, err := a.purchase(r.Context(), user, key, p)
	if err != nil {
		cartError(w, 503, "CHECKOUT_UNAVAILABLE", "Checkout could not be confirmed. Retry the same attempt.")
		return
	}
	if code != "" {
		cartError(w, 409, code, conflicts[code])
		return
	}
	status := 201
	if replay {
		status = 200
	}
	write(w, status, map[string]any{"data": result})
}

type snapshot struct {
	Offer                           string
	Quantity                        int
	Price                           int64
	Active                          bool
	Title, Platform, Region, Seller string
}

func (a API) purchase(ctx context.Context, user, key string, p purchase) (out receipt, replay bool, code string, err error) {
	raw, _ := json.Marshal(p)
	hash := fmt.Sprintf("%x", sha256.Sum256(raw))
	tx, err := a.DB.Begin(ctx)
	if err != nil {
		return
	}
	defer tx.Rollback(ctx)
	// The unique index waits for any competing claim to commit or roll back.
	tag, err := tx.Exec(ctx, `insert into checkout_requests(user_id,idempotency_key,request_hash)
 select id,$2,$3 from profiles where id=$1 on conflict(user_id,idempotency_key) do nothing`, user, key, hash)
	if err != nil {
		return
	}
	if tag.RowsAffected() == 0 {
		var previous string
		err = tx.QueryRow(ctx, `select c.request_hash,o.id::text,o.status,o.total_cents,o.currency
 from checkout_requests c join orders o on o.id=c.order_id and o.user_id=c.user_id
 where c.user_id=$1 and c.idempotency_key=$2`, user, key).Scan(&previous, &out.ID, &out.Status, &out.Total, &out.Currency)
		if err == pgx.ErrNoRows {
			return out, false, "CART_CHANGED", nil
		}
		if err != nil {
			return
		}
		if previous != hash {
			return out, false, "IDEMPOTENCY_CONFLICT", nil
		}
		return out, true, "", nil
	}
	// All cart writers acquire this same lock before reading or editing lines.
	var cart string
	err = tx.QueryRow(ctx, `select id::text from carts where user_id=$1 for update`, user).Scan(&cart)
	if err == pgx.ErrNoRows {
		return out, false, "CART_CHANGED", nil
	}
	if err != nil {
		return
	}
	rows, err := tx.Query(ctx, `select o.id::text,i.quantity,o.price_cents,o.active and p.active and s.active,
 p.title,f.label,r.label,s.display_name from cart_items i join offers o on o.id=i.offer_id
 join products p on p.id=o.product_id join sellers s on s.id=o.seller_id
 join platforms f on f.id=p.platform_id join regions r on r.id=p.region_id
 where i.cart_id=$1 order by o.id for update of i for share of o,p,s,f,r`, cart)
	if err != nil {
		return
	}
	lines, err := pgx.CollectRows(rows, pgx.RowToStructByPos[snapshot])
	if err != nil {
		return
	}
	if len(lines) != len(p.Items) {
		return out, false, "CART_CHANGED", nil
	}
	for i, l := range lines {
		item := p.Items[i]
		if item.Offer != l.Offer || item.Quantity != l.Quantity {
			return out, false, "CART_CHANGED", nil
		}
		if !l.Active {
			return out, false, "STOCK_UNAVAILABLE", nil
		}
		if item.Price != l.Price {
			return out, false, "PRICE_CHANGED", nil
		}
		out.Total += l.Price * int64(l.Quantity)
	}
	if out.Total > math.MaxInt32 {
		return out, false, "TOTAL_TOO_LARGE", nil
	}
	if p.Fail {
		return out, false, "PAYMENT_FAILED", nil
	}
	err = tx.QueryRow(ctx, `insert into orders(user_id,status,total_cents) values($1,'PAID',$2)
 returning id::text,status,currency`, user, out.Total).Scan(&out.ID, &out.Status, &out.Currency)
	if err != nil {
		return
	}
	for _, l := range lines {
		var item string
		err = tx.QueryRow(ctx, `insert into order_items(order_id,offer_id,product_title,platform_label,region_label,seller_name,unit_price_cents,quantity)
 values($1,$2,$3,$4,$5,$6,$7,$8) returning id::text`, out.ID, l.Offer, l.Title, l.Platform, l.Region, l.Seller, l.Price, l.Quantity).Scan(&item)
		if err != nil {
			return
		}
		// Wait for earlier buyers and recheck availability after their locks release.
		tag, err = tx.Exec(ctx, `with chosen as (
 select id from digital_keys where offer_id=$1 and allocated_order_item_id is null
 order by id limit $2 for update)
 update digital_keys k set allocated_order_item_id=$3,allocated_at=now()
 from chosen where k.id=chosen.id and k.allocated_order_item_id is null`, l.Offer, l.Quantity, item)
		if err != nil {
			return
		}
		if tag.RowsAffected() != int64(l.Quantity) {
			return out, false, "STOCK_UNAVAILABLE", nil
		}
	}
	tag, err = tx.Exec(ctx, `delete from cart_items where cart_id=$1`, cart)
	if err != nil {
		return
	}
	if tag.RowsAffected() != int64(len(lines)) {
		return out, false, "CART_CHANGED", nil
	}
	err = tx.QueryRow(ctx, `update checkout_requests set order_id=$3 where user_id=$1 and idempotency_key=$2 returning order_id::text`, user, key, out.ID).Scan(&out.ID)
	if err != nil {
		return
	}
	err = tx.Commit(ctx)
	return
}
