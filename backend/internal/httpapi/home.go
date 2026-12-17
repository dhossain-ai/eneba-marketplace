package httpapi

import (
	"net/http"
)

type homeProduct struct {
	ID                  string  `json:"id"`
	Slug                string  `json:"slug"`
	Title               string  `json:"title"`
	Kind                string  `json:"kind"`
	ArtworkURL          *string `json:"artwork_url"`
	Platform            string  `json:"platform"`
	Region              string  `json:"region"`
	FromPriceCents      *int    `json:"from_price_cents"`
	ReferencePriceCents *int    `json:"reference_price_cents"`
	Available           bool    `json:"available"`
}

type homeBanner struct {
	ID         string  `json:"id"`
	Title      string  `json:"title"`
	ImageURL   *string `json:"image_url"`
	TargetPath string  `json:"target_path"`
}

func (a API) homeBanners(w http.ResponseWriter, r *http.Request) {
	rows, err := a.DB.Query(r.Context(), `select id::text,title,image_url,target_path from public.home_banners where active order by sort_order,id`)
	if err != nil {
		homeError(w)
		return
	}
	defer rows.Close()
	items := []homeBanner{}
	for rows.Next() {
		var b homeBanner
		if rows.Scan(&b.ID, &b.Title, &b.ImageURL, &b.TargetPath) != nil {
			homeError(w)
			return
		}
		items = append(items, b)
	}
	if rows.Err() != nil {
		homeError(w)
		return
	}
	write(w, 200, map[string]any{"data": items})
}

func (a API) homeProducts(section string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		rows, err := a.DB.Query(r.Context(), `select p.id::text,p.slug,p.title,p.kind,p.artwork_url,pl.label,rg.label,price.from_price_cents,p.reference_price_cents,(price.from_price_cents is not null)
  from public.home_section_products h join public.products p on p.id=h.product_id
  join public.platforms pl on pl.id=p.platform_id join public.regions rg on rg.id=p.region_id
  left join lateral (select min(o.price_cents) as from_price_cents from public.offers o join public.sellers s on s.id=o.seller_id and s.active
    where o.product_id=p.id and o.active and exists(select 1 from public.digital_keys k where k.offer_id=o.id and k.allocated_order_item_id is null)) price on true
  where h.section=$1 and h.active and p.active order by h.sort_order,p.id`, section)
		if err != nil {
			homeError(w)
			return
		}
		defer rows.Close()
		items := []homeProduct{}
		for rows.Next() {
			var p homeProduct
			if rows.Scan(&p.ID, &p.Slug, &p.Title, &p.Kind, &p.ArtworkURL, &p.Platform, &p.Region, &p.FromPriceCents, &p.ReferencePriceCents, &p.Available) != nil {
				homeError(w)
				return
			}
			items = append(items, p)
		}
		if rows.Err() != nil {
			homeError(w)
			return
		}
		write(w, 200, map[string]any{"data": items})
	}
}

func homeError(w http.ResponseWriter) {
	write(w, 503, map[string]any{"error": map[string]string{"code": "DATABASE_UNAVAILABLE", "message": "Homepage content is unavailable"}})
}
