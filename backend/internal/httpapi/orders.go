package httpapi

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

type orderSummary struct {
	ID       string    `json:"order_id"`
	Status   string    `json:"status"`
	Total    int64     `json:"total_cents"`
	Currency string    `json:"currency"`
	Created  time.Time `json:"created_at"`
}

func (a API) orders(w http.ResponseWriter, r *http.Request) {
	user, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	page, limit := 1, 12
	for k, v := range r.URL.Query() {
		n, err := strconv.Atoi(v[0])
		if err != nil || len(v) != 1 || n < 1 || n > 10000 || (k == "limit" && n > 100) || (k != "page" && k != "limit") {
			cartError(w, 400, "INVALID_PARAMETERS", "Invalid order pagination")
			return
		}
		if k == "page" {
			page = n
		} else {
			limit = n
		}
	}
	var total int
	ctx := r.Context()
	if err := a.DB.QueryRow(ctx, `select count(*) from orders where user_id=$1`, user).Scan(&total); err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Orders unavailable")
		return
	}
	rows, err := a.DB.Query(ctx, `select id::text,status,total_cents,currency,created_at from orders
 where user_id=$1 order by created_at desc,id desc limit $2 offset $3`, user, limit, (page-1)*limit)
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Orders unavailable")
		return
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[orderSummary])
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Orders unavailable")
		return
	}
	write(w, 200, map[string]any{"data": list, "meta": map[string]int{"page": page, "limit": limit, "total": total}})
}

func (a API) order(w http.ResponseWriter, r *http.Request) {
	user, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	id := r.PathValue("id")
	if !cartUUID.MatchString(id) {
		cartError(w, 404, "NOT_FOUND", "Order not found")
		return
	}
	var detail struct {
		orderSummary
		Items json.RawMessage `json:"items"`
	}
	err := a.DB.QueryRow(r.Context(), `select o.id::text,o.status,o.total_cents,o.currency,o.created_at,
 (select json_agg(json_build_object(
 'offer_id',i.offer_id,'product_title',i.product_title,'platform_label',i.platform_label,
 'region_label',i.region_label,'seller_name',i.seller_name,'unit_price_cents',i.unit_price_cents,
 'quantity',i.quantity,'keys',(select json_agg(k.demo_code order by k.id) from digital_keys k
 where k.allocated_order_item_id=i.id and k.offer_id=i.offer_id)) order by i.offer_id)
 from order_items i where i.order_id=o.id)
 from orders o where o.user_id=$1 and o.id=$2`, user, id).Scan(&detail.ID, &detail.Status, &detail.Total, &detail.Currency, &detail.Created, &detail.Items)
	if err == pgx.ErrNoRows {
		cartError(w, 404, "NOT_FOUND", "Order not found")
		return
	}
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Order unavailable")
		return
	}
	write(w, 200, map[string]any{"data": detail})
}
