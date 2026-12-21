package httpapi

import (
	"net/http"
	"strings"
)

func (a API) adminClassifications(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select json_build_object(
		'platforms', (select coalesce(json_agg(p order by label,id),'[]') from public.platforms p),
		'regions', (select coalesce(json_agg(r order by label,id),'[]') from public.regions r))`)
}

func (a API) adminProducts(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select coalesce(json_agg(p order by title,id),'[]') from (
		select p.id,p.slug,p.title,p.description,p.kind,p.platform_id,p.region_id,p.artwork_url,
			p.reference_price_cents,p.active,pl.label as platform,rg.label as region
		from public.products p join public.platforms pl on pl.id=p.platform_id
		join public.regions rg on rg.id=p.region_id
	) p`)
}

type adminProductInput struct {
	Slug           string  `json:"slug"`
	Title          string  `json:"title"`
	Description    string  `json:"description"`
	Kind           string  `json:"kind"`
	PlatformID     string  `json:"platform_id"`
	RegionID       string  `json:"region_id"`
	ArtworkURL     *string `json:"artwork_url"`
	ReferenceCents *int32  `json:"reference_price_cents"`
	Active         *bool   `json:"active"`
}

func (a API) saveAdminProduct(w http.ResponseWriter, r *http.Request) {
	var body *adminProductInput
	if !adminReadBody(w, r, &body) {
		return
	}
	body.Title = strings.TrimSpace(body.Title)
	if !adminText(body.Title, 1, 150) || !adminText(body.Description, 0, 4000) ||
		len(body.Slug) > 100 || !adminSlug.MatchString(body.Slug) ||
		(body.Kind != "game_key" && body.Kind != "gift_card") ||
		!cartUUID.MatchString(body.PlatformID) || !cartUUID.MatchString(body.RegionID) ||
		!adminArtwork(body.ArtworkURL) || (body.ReferenceCents != nil && *body.ReferenceCents < 0) || body.Active == nil {
		cartError(w, 422, "INVALID_INPUT", "Check the title, slug, description, kind, platform, region, artwork and reference price")
		return
	}
	args := []any{body.Slug, body.Title, body.Description, body.Kind, body.PlatformID, body.RegionID, body.ArtworkURL, body.ReferenceCents, body.Active}
	if r.Method == http.MethodPost {
		a.adminSave(w, r, `insert into public.products
			(slug,title,description,kind,platform_id,region_id,artwork_url,reference_price_cents,active)
			values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, args...)
		return
	}
	if id, ok := adminID(w, r); ok {
		a.adminSave(w, r, `update public.products set title=$2,description=$3,kind=$4,
			platform_id=$5,region_id=$6,artwork_url=$7,reference_price_cents=$8,active=$9,updated_at=now()
			where id=$10 and slug=$1 returning id`, append(args, id)...)
	}
}

func (a API) adminSellers(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select coalesce(json_agg(s order by display_name,id),'[]')
		from (select id,display_name,rating_demo,active from public.sellers) s`)
}

func (a API) saveAdminSeller(w http.ResponseWriter, r *http.Request) {
	var body *struct {
		Name   string `json:"display_name"`
		Active *bool  `json:"active"`
	}
	if !adminReadBody(w, r, &body) {
		return
	}
	body.Name = strings.TrimSpace(body.Name)
	if !adminText(body.Name, 1, 100) || body.Active == nil {
		cartError(w, 422, "INVALID_INPUT", "Enter a seller name and visibility")
		return
	}
	if r.Method == http.MethodPost {
		a.adminSave(w, r, `insert into public.sellers(display_name,active) values($1,$2) returning id`, body.Name, body.Active)
		return
	}
	if id, ok := adminID(w, r); ok {
		a.adminSave(w, r, `update public.sellers set display_name=$1,active=$2 where id=$3 returning id`, body.Name, body.Active, id)
	}
}

const adminOfferStock = `from public.offers o
	join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id
	cross join lateral (
		select count(*) filter (where allocated_order_item_id is null) as available_quantity,
			count(*) filter (where allocated_order_item_id is not null) as allocated_quantity
		from public.digital_keys where offer_id=o.id
	) stock`

func (a API) adminOffers(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select coalesce(json_agg(item order by product_title,seller_name,id),'[]') from (
		select o.id,o.product_id,o.seller_id,p.title as product_title,p.artwork_url as product_artwork_url,s.display_name as seller_name,
			o.price_cents,o.active,(o.active and p.active and s.active) as eligible,
			stock.available_quantity,stock.allocated_quantity `+adminOfferStock+`
	) item`)
}

type adminOfferPrice struct {
	Cents  int32 `json:"price_cents"`
	Active *bool `json:"active"`
}

func (a API) createAdminOffer(w http.ResponseWriter, r *http.Request) {
	var body *struct {
		adminOfferPrice
		ProductID string `json:"product_id"`
		SellerID  string `json:"seller_id"`
	}
	if !adminReadBody(w, r, &body) {
		return
	}
	if !cartUUID.MatchString(body.ProductID) || !cartUUID.MatchString(body.SellerID) || body.Cents <= 0 || body.Active == nil {
		cartError(w, 422, "INVALID_INPUT", "Select a product and seller and enter a positive price in EUR cents")
		return
	}
	a.adminSave(w, r, `insert into public.offers(product_id,seller_id,price_cents,active)
		values($1,$2,$3,$4) returning id`, body.ProductID, body.SellerID, body.Cents, body.Active)
}

func (a API) updateAdminOffer(w http.ResponseWriter, r *http.Request) {
	id, ok := adminID(w, r)
	if !ok {
		return
	}
	var body *adminOfferPrice
	if !adminReadBody(w, r, &body) {
		return
	}
	if body.Cents <= 0 || body.Active == nil {
		cartError(w, 422, "INVALID_INPUT", "Enter a positive price in EUR cents and select offer visibility")
		return
	}
	a.adminSave(w, r, `update public.offers set price_cents=$1,active=$2,updated_at=now()
		where id=$3 returning id`, body.Cents, body.Active, id)
}
