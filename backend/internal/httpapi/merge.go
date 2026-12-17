package httpapi

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"
)

type mergeItem struct {
	OfferID        string `json:"offer_id"`
	Quantity       int    `json:"quantity"`
	SeenPriceCents int    `json:"seen_price_cents"`
}
type mergeResult struct {
	OfferID   string `json:"offer_id"`
	Added     int    `json:"added"`
	Remaining int    `json:"remaining"`
}
type mergeBody struct {
	OperationID string      `json:"operation_id"`
	Items       []mergeItem `json:"items"`
}

func (a API) mergeCart(w http.ResponseWriter, r *http.Request) {
	sub, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	var body mergeBody
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32768))
	dec.DisallowUnknownFields()
	if dec.Decode(&body) != nil || !cartUUID.MatchString(body.OperationID) || len(body.Items) == 0 || len(body.Items) > 100 {
		cartError(w, 400, "INVALID_REQUEST", "Invalid merge request")
		return
	}
	var extra any
	if !errors.Is(dec.Decode(&extra), io.EOF) {
		cartError(w, 400, "INVALID_REQUEST", "Invalid JSON")
		return
	}
	seen := map[string]bool{}
	for _, item := range body.Items {
		if !cartUUID.MatchString(item.OfferID) || item.Quantity < 1 || item.Quantity > 99 || item.SeenPriceCents < 0 || seen[strings.ToLower(item.OfferID)] {
			cartError(w, 400, "INVALID_REQUEST", "Invalid merge items")
			return
		}
		seen[strings.ToLower(item.OfferID)] = true
	}
	raw, _ := json.Marshal(body.Items)
	hash := sha256.Sum256(raw)
	requestHash := hex.EncodeToString(hash[:])
	tx, err := a.DB.Begin(r.Context())
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	defer tx.Rollback(r.Context())
	_, err = tx.Exec(r.Context(), `insert into public.profiles(id) values($1) on conflict(id) do nothing`, sub)
	if err == nil {
		_, err = tx.Exec(r.Context(), `insert into public.carts(user_id) values($1) on conflict(user_id) do nothing`, sub)
	}
	var cartID string
	if err == nil {
		err = tx.QueryRow(r.Context(), `select id::text from public.carts where user_id=$1 for update`, sub).Scan(&cartID)
	}
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	var oldHash string
	var oldResult []byte
	err = tx.QueryRow(r.Context(), `select request_hash,result from public.cart_merge_requests where user_id=$1 and operation_id=$2`, sub, body.OperationID).Scan(&oldHash, &oldResult)
	if err == nil {
		if oldHash != requestHash {
			cartError(w, 409, "IDEMPOTENCY_CONFLICT", "Merge ID already used for different items")
			return
		}
		var results []mergeResult
		if json.Unmarshal(oldResult, &results) != nil {
			cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
			return
		}
		write(w, 200, map[string]any{"data": results})
		return
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	results := make([]mergeResult, 0, len(body.Items))
	for _, item := range body.Items {
		var stock int
		var active bool
		err = tx.QueryRow(r.Context(), `select (select count(*)::int from public.digital_keys k where k.offer_id=o.id and k.allocated_order_item_id is null),o.active and p.active and s.active from public.offers o join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id where o.id=$1`, item.OfferID).Scan(&stock, &active)
		if errors.Is(err, pgx.ErrNoRows) {
			results = append(results, mergeResult{item.OfferID, 0, item.Quantity})
			continue
		}
		if err != nil {
			cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
			return
		}
		var existing int
		err = tx.QueryRow(r.Context(), `select quantity from public.cart_items where cart_id=$1 and offer_id=$2`, cartID, item.OfferID).Scan(&existing)
		if errors.Is(err, pgx.ErrNoRows) {
			existing = 0
		} else if err != nil {
			cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
			return
		}
		added := 0
		if active {
			added = min(item.Quantity, max(0, min(stock, 99)-existing))
		}
		if added > 0 {
			_, err = tx.Exec(r.Context(), `insert into public.cart_items(cart_id,offer_id,quantity,last_seen_price_cents) values($1,$2,$3,$4) on conflict(cart_id,offer_id) do update set quantity=public.cart_items.quantity+excluded.quantity`, cartID, item.OfferID, added, item.SeenPriceCents)
			if err != nil {
				cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
				return
			}
		}
		results = append(results, mergeResult{item.OfferID, added, item.Quantity - added})
	}
	resultJSON, _ := json.Marshal(results)
	_, err = tx.Exec(r.Context(), `insert into public.cart_merge_requests(user_id,operation_id,request_hash,result) values($1,$2,$3,$4::jsonb)`, sub, body.OperationID, requestHash, string(resultJSON))
	if err == nil {
		err = tx.Commit(r.Context())
	}
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	write(w, 200, map[string]any{"data": results})
}
