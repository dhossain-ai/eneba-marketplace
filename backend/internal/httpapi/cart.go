package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"

	"github.com/jackc/pgx/v5"
)

var cartUUID = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

type cartLine struct {
	OfferID            string `json:"offer_id"`
	Slug               string `json:"slug"`
	Title              string `json:"title"`
	Seller             string `json:"seller"`
	Quantity           int    `json:"quantity"`
	LastSeenPriceCents int    `json:"last_seen_price_cents"`
	PriceCents         int    `json:"price_cents"`
	AvailableQuantity  int    `json:"available_quantity"`
	Available          bool   `json:"available"`
}

func cartError(w http.ResponseWriter, status int, code, message string) {
	write(w, status, map[string]any{"error": map[string]string{"code": code, "message": message}})
}

func (a API) cartActor(w http.ResponseWriter, r *http.Request) (string, bool) {
	w.Header().Set("Cache-Control", "no-store")
	sub, err := a.Auth.Verify(r.Context(), r.Header.Get("Authorization"))
	if err != nil {
		cartError(w, 401, "UNAUTHORIZED", "Valid sign-in required")
		return "", false
	}
	return sub, true
}

func (a API) getCart(w http.ResponseWriter, r *http.Request) {
	sub, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	lines, err := a.readCart(r, sub)
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	write(w, 200, map[string]any{"data": lines})
}

func (a API) readCart(r *http.Request, sub string) ([]cartLine, error) {
	rows, err := a.DB.Query(r.Context(), `select o.id::text,p.slug,p.title,s.display_name,ci.quantity,ci.last_seen_price_cents,o.price_cents,
 (select count(*)::int from public.digital_keys k where k.offer_id=o.id and k.allocated_order_item_id is null),
 (p.active and s.active and o.active)
 from public.carts c join public.cart_items ci on ci.cart_id=c.id join public.offers o on o.id=ci.offer_id
 join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id where c.user_id=$1 order by o.id`, sub)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	lines := make([]cartLine, 0)
	for rows.Next() {
		var l cartLine
		if err = rows.Scan(&l.OfferID, &l.Slug, &l.Title, &l.Seller, &l.Quantity, &l.LastSeenPriceCents, &l.PriceCents, &l.AvailableQuantity, &l.Available); err != nil {
			return nil, err
		}
		lines = append(lines, l)
	}
	return lines, rows.Err()
}

func (a API) putCartItem(w http.ResponseWriter, r *http.Request) {
	sub, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	id := r.PathValue("offerId")
	var body struct {
		Quantity       *int `json:"quantity"`
		SeenPriceCents *int `json:"seen_price_cents"`
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	dec.DisallowUnknownFields()
	if !cartUUID.MatchString(id) || dec.Decode(&body) != nil || body.Quantity == nil || *body.Quantity < 0 || *body.Quantity > 99 || (*body.Quantity > 0 && (body.SeenPriceCents == nil || *body.SeenPriceCents < 0)) {
		cartError(w, 400, "INVALID_REQUEST", "Invalid offer, quantity or seen price")
		return
	}
	var extra any
	if !errors.Is(dec.Decode(&extra), io.EOF) {
		cartError(w, 400, "INVALID_REQUEST", "Invalid JSON")
		return
	}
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
	if *body.Quantity == 0 {
		_, err = tx.Exec(r.Context(), `delete from public.cart_items where cart_id=$1 and offer_id=$2`, cartID, id)
	} else {
		var price, stock int
		var active bool
		err = tx.QueryRow(r.Context(), `select o.price_cents,(select count(*)::int from public.digital_keys k where k.offer_id=o.id and k.allocated_order_item_id is null),o.active and p.active and s.active from public.offers o join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id where o.id=$1`, id).Scan(&price, &stock, &active)
		if errors.Is(err, pgx.ErrNoRows) {
			cartError(w, 409, "OFFER_UNAVAILABLE", "Offer is unavailable")
			return
		}
		if err == nil && (!active || stock < *body.Quantity) {
			cartError(w, 409, "STOCK_UNAVAILABLE", "Requested quantity is unavailable")
			return
		}
		if err == nil {
			_, err = tx.Exec(r.Context(), `insert into public.cart_items(cart_id,offer_id,quantity,last_seen_price_cents) values($1,$2,$3,$4) on conflict(cart_id,offer_id) do update set quantity=excluded.quantity`, cartID, id, *body.Quantity, *body.SeenPriceCents)
		}
	}
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	if err = tx.Commit(r.Context()); err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	lines, err := a.readCart(r, sub)
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Cart unavailable")
		return
	}
	write(w, 200, map[string]any{"data": lines})
}
