package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

type quoteAcceptance struct {
	OfferID    string `json:"offer_id"`
	PriceCents int    `json:"price_cents"`
}

func (a API) checkoutQuote(w http.ResponseWriter, r *http.Request) {
	sub, ok := a.cartActor(w, r)
	if !ok {
		return
	}
	var body struct {
		AcceptedPrices []quoteAcceptance `json:"accepted_prices"`
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&body); err != nil && !errors.Is(err, io.EOF) {
		cartError(w, 400, "INVALID_REQUEST", "Invalid quote request")
		return
	}
	var extra any
	if !errors.Is(dec.Decode(&extra), io.EOF) {
		cartError(w, 400, "INVALID_REQUEST", "Invalid quote request")
		return
	}
	accepted := map[string]int{}
	for _, p := range body.AcceptedPrices {
		if !cartUUID.MatchString(p.OfferID) || p.PriceCents < 0 {
			cartError(w, 400, "INVALID_REQUEST", "Invalid accepted price")
			return
		}
		if _, exists := accepted[p.OfferID]; exists {
			cartError(w, 400, "INVALID_REQUEST", "Duplicate accepted price")
			return
		}
		accepted[p.OfferID] = p.PriceCents
	}
	lines, err := a.readCart(r, sub)
	if err != nil {
		cartError(w, 503, "DATABASE_UNAVAILABLE", "Quote unavailable")
		return
	}
	type quoteLine struct {
		cartLine
		PriceChanged     bool  `json:"price_changed"`
		StockUnavailable bool  `json:"stock_unavailable"`
		LineTotalCents   int64 `json:"line_total_cents"`
	}
	result := make([]quoteLine, 0, len(lines))
	var total int64
	ready := len(lines) > 0
	for _, l := range lines {
		expected := l.LastSeenPriceCents
		if p, exists := accepted[l.OfferID]; exists {
			expected = p
		}
		changed := expected != l.PriceCents
		unavailable := !l.Available || l.AvailableQuantity < l.Quantity
		amount := int64(l.PriceCents) * int64(l.Quantity)
		total += amount
		if changed || unavailable {
			ready = false
		}
		result = append(result, quoteLine{l, changed, unavailable, amount})
	}
	write(w, 200, map[string]any{"data": map[string]any{"items": result, "subtotal_cents": total, "currency": "EUR", "ready": ready}})
}
