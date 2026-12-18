package httpapi

import (
	"net/http"
	"strconv"
	"strings"
)

func (a API) catalog(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	allowed := map[string]bool{"q": true, "platform": true, "region": true, "kind": true, "min_price_cents": true, "max_price_cents": true, "sort": true, "page": true, "limit": true, "deals": true}
	for k, v := range q {
		if !allowed[k] || len(v) != 1 {
			catalogBad(w)
			return
		}
	}
	term := strings.TrimSpace(q.Get("q"))
	platform := q.Get("platform")
	region := q.Get("region")
	kind := q.Get("kind")
	sort := q.Get("sort")
	deals := q.Get("deals")
	if deals != "" && deals != "true" {
		catalogBad(w)
		return
	}
	if len(term) > 100 || len(platform) > 80 || len(region) > 80 || (kind != "" && kind != "game_key" && kind != "gift_card") {
		catalogBad(w)
		return
	}
	order := map[string]string{"": "lower(title), id", "relevance": "rank desc, lower(title), id", "price_asc": "from_price_cents asc nulls last, lower(title), id", "price_desc": "from_price_cents desc nulls last, lower(title), id", "title": "lower(title), id"}[sort]
	if order == "" {
		catalogBad(w)
		return
	}
	if sort == "" && term != "" {
		order = "rank desc, lower(title), id"
	}
	number := func(key string, fallback, min, max int) (int, bool) {
		s := q.Get(key)
		if s == "" {
			return fallback, true
		}
		n, e := strconv.Atoi(s)
		return n, e == nil && n >= min && n <= max
	}
	page, ok := number("page", 1, 1, 10000)
	if !ok {
		catalogBad(w)
		return
	}
	limit, ok := number("limit", 12, 1, 100)
	if !ok {
		catalogBad(w)
		return
	}
	min, ok := number("min_price_cents", 0, 0, 100000000)
	if !ok {
		catalogBad(w)
		return
	}
	max, ok := number("max_price_cents", 100000000, 0, 100000000)
	if !ok || min > max {
		catalogBad(w)
		return
	}
	// Escape SQL LIKE metacharacters so search input is treated as literal text.
	escaped := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(term)
	base := `with catalog as (select p.id,p.slug,p.title,p.kind,p.artwork_url,pl.label platform,rg.label region,pl.slug platform_slug,rg.slug region_slug,price.from_price_cents,p.reference_price_cents, case when lower(p.title)=lower($1) then 3 when p.title ilike '%' || $2 || '%' then 2 else greatest(similarity(p.title,$1),word_similarity($1,p.title)) end rank from public.products p join public.platforms pl on pl.id=p.platform_id join public.regions rg on rg.id=p.region_id left join lateral (select min(o.price_cents) from_price_cents from public.offers o join public.sellers s on s.id=o.seller_id and s.active where o.product_id=p.id and o.active and exists(select 1 from public.digital_keys k where k.offer_id=o.id and k.allocated_order_item_id is null)) price on true where p.active), filtered as (select * from catalog where ($1='' or title ilike '%' || $2 || '%' or word_similarity($1,title)>=0.3) and ($3='' or platform_slug=$3) and ($4='' or region_slug=$4) and ($5='' or kind=$5) and (($6=0 and $7=100000000) or from_price_cents between $6 and $7) and (not $10 or (from_price_cents is not null and reference_price_cents > from_price_cents))) `
	args := []any{term, escaped, platform, region, kind, min, max, 0, 0, deals == "true"}
	var total int
	if err := a.DB.QueryRow(r.Context(), base+`select count(*) from filtered where $8::int = 0 and $9::int = 0`, args...).Scan(&total); err != nil {
		catalogError(w)
		return
	}
	rows, err := a.DB.Query(r.Context(), base+`select id::text,slug,title,kind,artwork_url,platform,region,from_price_cents,reference_price_cents,(from_price_cents is not null) from filtered order by `+order+` limit $8 offset $9`, term, escaped, platform, region, kind, min, max, limit, (page-1)*limit, deals == "true")
	if err != nil {
		catalogError(w)
		return
	}
	defer rows.Close()
	items := []homeProduct{}
	for rows.Next() {
		var p homeProduct
		if rows.Scan(&p.ID, &p.Slug, &p.Title, &p.Kind, &p.ArtworkURL, &p.Platform, &p.Region, &p.FromPriceCents, &p.ReferencePriceCents, &p.Available) != nil {
			catalogError(w)
			return
		}
		items = append(items, p)
	}
	if rows.Err() != nil {
		catalogError(w)
		return
	}
	write(w, 200, map[string]any{"data": items, "meta": map[string]int{"page": page, "limit": limit, "total": total}})
}
func catalogBad(w http.ResponseWriter) {
	write(w, 400, map[string]any{"error": map[string]string{"code": "INVALID_PARAMETERS", "message": "Invalid catalog parameters"}})
}
func catalogError(w http.ResponseWriter) {
	write(w, 503, map[string]any{"error": map[string]string{"code": "DATABASE_UNAVAILABLE", "message": "Catalog is unavailable"}})
}
func (a API) facets(w http.ResponseWriter, r *http.Request) {
	type facet struct {
		Slug  string `json:"slug"`
		Label string `json:"label"`
	}
	result := map[string][]facet{"platforms": {}, "regions": {}}
	for _, x := range []struct{ name, query string }{{"platforms", `select distinct pl.slug,pl.label from public.platforms pl join public.products p on p.platform_id=pl.id where p.active order by pl.label,pl.slug`}, {"regions", `select distinct rg.slug,rg.label from public.regions rg join public.products p on p.region_id=rg.id where p.active order by rg.label,rg.slug`}} {
		rows, err := a.DB.Query(r.Context(), x.query)
		if err != nil {
			catalogError(w)
			return
		}
		for rows.Next() {
			var f facet
			if rows.Scan(&f.Slug, &f.Label) != nil {
				rows.Close()
				catalogError(w)
				return
			}
			result[x.name] = append(result[x.name], f)
		}
		err = rows.Err()
		rows.Close()
		if err != nil {
			catalogError(w)
			return
		}
	}
	write(w, 200, map[string]any{"data": result})
}
