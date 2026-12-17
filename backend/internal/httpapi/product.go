package httpapi

import (
	"errors"
	"github.com/jackc/pgx/v5"
	"net/http"
)

type offer struct {
	ID       string `json:"id"`
	Seller   seller `json:"seller"`
	Price    int    `json:"price_cents"`
	Quantity int    `json:"available_quantity"`
	Currency string `json:"currency"`
}
type seller struct {
	ID     string   `json:"id"`
	Name   string   `json:"name"`
	Rating *float64 `json:"rating_demo"`
}

func missing(w http.ResponseWriter) {
	write(w, 404, map[string]any{"error": map[string]string{"code": "NOT_FOUND", "message": "Product not found"}})
}
func (a API) productOffers(r *http.Request) ([]offer, error) {
	rows, err := a.DB.Query(r.Context(), `select o.id::text,s.id::text,s.display_name,s.rating_demo::float8,o.price_cents,count(k.id)::int from public.offers o join public.products p on p.id=o.product_id and p.active join public.sellers s on s.id=o.seller_id and s.active left join public.digital_keys k on k.offer_id=o.id and k.allocated_order_item_id is null where p.slug=$1 and o.active group by o.id,s.id order by o.price_cents,o.id`, r.PathValue("slug"))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []offer{}
	for rows.Next() {
		var o offer
		o.Currency = "EUR"
		if err = rows.Scan(&o.ID, &o.Seller.ID, &o.Seller.Name, &o.Seller.Rating, &o.Price, &o.Quantity); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}
func (a API) product(w http.ResponseWriter, r *http.Request) {
	var p homeProduct
	var description string
	err := a.DB.QueryRow(r.Context(), `select p.id::text,p.slug,p.title,p.kind,p.artwork_url,pl.label,rg.label,p.reference_price_cents,p.description from public.products p join public.platforms pl on pl.id=p.platform_id join public.regions rg on rg.id=p.region_id where p.slug=$1 and p.active`, r.PathValue("slug")).Scan(&p.ID, &p.Slug, &p.Title, &p.Kind, &p.ArtworkURL, &p.Platform, &p.Region, &p.ReferencePriceCents, &description)
	if errors.Is(err, pgx.ErrNoRows) {
		missing(w)
		return
	}
	if err != nil {
		catalogError(w)
		return
	}
	offers, err := a.productOffers(r)
	if err != nil {
		catalogError(w)
		return
	}
	for _, o := range offers {
		if o.Quantity > 0 {
			price := o.Price
			p.FromPriceCents = &price
			p.Available = true
			break
		}
	}
	write(w, 200, map[string]any{"data": map[string]any{"id": p.ID, "slug": p.Slug, "title": p.Title, "kind": p.Kind, "artwork_url": p.ArtworkURL, "platform": p.Platform, "region": p.Region, "reference_price_cents": p.ReferencePriceCents, "description": description, "from_price_cents": p.FromPriceCents, "available": p.Available}})
}
func (a API) offers(w http.ResponseWriter, r *http.Request) {
	var exists bool
	err := a.DB.QueryRow(r.Context(), `select exists(select 1 from public.products where slug=$1 and active)`, r.PathValue("slug")).Scan(&exists)
	if err != nil {
		catalogError(w)
		return
	}
	if !exists {
		missing(w)
		return
	}
	offers, err := a.productOffers(r)
	if err != nil {
		catalogError(w)
		return
	}
	write(w, 200, map[string]any{"data": offers})
}
