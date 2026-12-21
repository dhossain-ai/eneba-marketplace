package httpapi

import (
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

func (a API) adminOverview(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select json_build_object(
		'active_products', (select count(*) from public.products where active),
		'active_sellers', (select count(*) from public.sellers where active),
		'paid_orders', (select count(*) from public.orders where status='PAID'),
		'available_keys', coalesce(sum(stock.available_quantity),0),
		'low_stock_offers', count(*) filter (where stock.available_quantity between 1 and 4),
		'out_of_stock_offers', count(*) filter (where stock.available_quantity=0)
	) `+adminOfferStock+` where o.active and p.active and s.active`)
}

func (a API) adminKeyCounts(w http.ResponseWriter, r *http.Request) {
	if id, ok := adminID(w, r); ok {
		a.adminJSON(w, r, `select row_to_json(stock) `+adminOfferStock+` where o.id=$1`, id)
	}
}

var adminDemoKey = regexp.MustCompile(`^DEMO-[A-Z0-9]+(?:-[A-Z0-9]+)*$`)

func (a API) importAdminKeys(w http.ResponseWriter, r *http.Request) {
	id, ok := adminID(w, r)
	if !ok {
		return
	}
	var body *struct {
		Keys []string `json:"keys"`
	}
	if !adminReadBody(w, r, &body) {
		return
	}
	if len(body.Keys) < 1 || len(body.Keys) > 200 {
		cartError(w, 422, "INVALID_INPUT", "Enter between 1 and 200 fictional demonstration keys")
		return
	}
	for i, key := range body.Keys {
		key = strings.ToUpper(strings.TrimSpace(key))
		if len(key) > 64 || !adminDemoKey.MatchString(key) {
			cartError(w, 422, "INVALID_INPUT", "Each fictional key must begin with DEMO- and use letters, numbers and hyphens")
			return
		}
		body.Keys[i] = key
	}
	ctx := r.Context()
	tx, err := a.DB.Begin(ctx)
	if err != nil {
		adminDBError(w, err)
		return
	}
	defer tx.Rollback(ctx)

	// A duplicate aborts the batch without producing a database error that
	// could include the original key. Insert in code order for concurrent imports.
	var exists bool
	var count int
	err = tx.QueryRow(ctx, `with target as (select id from public.offers where id=$1), imported as (
		insert into public.digital_keys(offer_id,demo_code)
		select target.id,code from target cross join unnest($2::text[]) as k(code) order by code
		on conflict (demo_code) do nothing returning 1
	) select exists(select 1 from target),count(*) from imported`, id, body.Keys).Scan(&exists, &count)
	if err != nil {
		adminDBError(w, err)
		return
	}
	if !exists {
		cartError(w, 404, "NOT_FOUND", "Offer not found")
		return
	}
	if count != len(body.Keys) {
		cartError(w, 409, "DUPLICATE", "One or more demonstration keys already exist")
		return
	}
	if err = tx.Commit(ctx); err != nil {
		adminDBError(w, err)
		return
	}
	write(w, 201, map[string]any{"data": map[string]int{"imported": count}})
}

func (a API) adminOrders(w http.ResponseWriter, r *http.Request) {
	query, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil {
		cartError(w, 400, "INVALID_PARAMETERS", "Invalid order search query")
		return
	}
	for name := range query {
		if name != "ref" && name != "page" {
			cartError(w, 400, "INVALID_PARAMETERS", "Unknown order search parameter")
			return
		}
	}
	ref := strings.TrimSpace(query.Get("ref"))
	page := 1
	if query.Has("page") {
		page, err = strconv.Atoi(query.Get("page"))
	}
	if err != nil || page < 1 || page > 10000 || len(query["page"]) > 1 || len(query["ref"]) > 1 ||
		len(ref) > 36 || (ref != "" && !adminOrderReference.MatchString(ref)) {
		cartError(w, 400, "INVALID_PARAMETERS", "Enter a valid order reference prefix and page")
		return
	}
	const limit = 25
	var data json.RawMessage
	var total int
	err = a.DB.QueryRow(r.Context(), `with matches as (
		select id,status,total_cents,currency,created_at from public.orders
		where starts_with(id::text,$1)
	), page as (
		select o.*, (select coalesce(json_agg(i order by i.product_title,i.seller_name,i.id),'[]')
			from (select oi.id,oi.product_title,oi.seller_name,oi.quantity,oi.unit_price_cents,p.artwork_url as product_artwork_url
				from public.order_items oi left join public.offers current_offer on current_offer.id=oi.offer_id
				left join public.products p on p.id=current_offer.product_id where oi.order_id=o.id) i) as items
		from matches o order by created_at desc,id desc limit $2 offset $3
	) select coalesce((select json_agg(page order by created_at desc,id desc) from page),'[]'),
		(select count(*) from matches)`, strings.ToLower(ref), limit, (page-1)*limit).Scan(&data, &total)
	if err != nil {
		adminDBError(w, err)
		return
	}
	write(w, 200, map[string]any{"data": data, "meta": map[string]int{"page": page, "limit": limit, "total": total}})
}

var adminOrderReference = regexp.MustCompile(`^[a-fA-F0-9-]+$`)

func (a API) adminBanners(w http.ResponseWriter, r *http.Request) {
	a.adminJSON(w, r, `select coalesce(json_agg(b order by sort_order,id),'[]') from public.home_banners b`)
}

type adminPlacement struct {
	SortOrder *int32 `json:"sort_order"`
	Active    *bool  `json:"active"`
}

func (p adminPlacement) valid() bool {
	return p.SortOrder != nil && *p.SortOrder >= 0 && p.Active != nil
}

func (a API) saveAdminBanner(w http.ResponseWriter, r *http.Request) {
	var body *struct {
		adminPlacement
		Title      string  `json:"title"`
		Image      *string `json:"image_url"`
		TargetPath string  `json:"target_path"`
	}
	if !adminReadBody(w, r, &body) {
		return
	}
	body.Title = strings.TrimSpace(body.Title)
	if !body.valid() || !adminText(body.Title, 1, 150) || !adminArtwork(body.Image) ||
		len(body.TargetPath) > 110 || !adminTarget.MatchString(body.TargetPath) {
		cartError(w, 422, "INVALID_INPUT", "Check the title, image, storefront target path, order and visibility")
		return
	}
	args := []any{body.Title, body.Image, body.TargetPath, body.SortOrder, body.Active}
	if r.Method == http.MethodPost {
		a.adminSave(w, r, `insert into public.home_banners(title,image_url,target_path,sort_order,active)
			values($1,$2,$3,$4,$5) returning id`, args...)
		return
	}
	if id, ok := adminID(w, r); ok {
		a.adminSave(w, r, `update public.home_banners set title=$1,image_url=$2,target_path=$3,
			sort_order=$4,active=$5 where id=$6 returning id`, append(args, id)...)
	}
}

func adminHomeSection(w http.ResponseWriter, r *http.Request) (string, bool) {
	switch r.PathValue("section") {
	case "best-sellers":
		return "best_sellers", true
	case "deals":
		return "deals", true
	default:
		cartError(w, 404, "NOT_FOUND", "Homepage section not found")
		return "", false
	}
}

func (a API) adminHomeProducts(w http.ResponseWriter, r *http.Request) {
	if section, ok := adminHomeSection(w, r); ok {
		a.adminJSON(w, r, `select coalesce(json_agg(item order by sort_order,product_id),'[]') from (
			select h.product_id,h.sort_order,h.active,p.title,p.active as product_active
			from public.home_section_products h join public.products p on p.id=h.product_id where h.section=$1
		) item`, section)
	}
}

func (a API) saveAdminHomeProduct(w http.ResponseWriter, r *http.Request) {
	section, ok := adminHomeSection(w, r)
	if !ok {
		return
	}
	id, ok := adminID(w, r)
	if !ok {
		return
	}
	var body *adminPlacement
	if !adminReadBody(w, r, &body) {
		return
	}
	if !body.valid() {
		cartError(w, 422, "INVALID_INPUT", "Enter a nonnegative display order and visibility")
		return
	}
	a.adminSave(w, r, `insert into public.home_section_products(section,product_id,sort_order,active) values($1,$2,$3,$4)
		on conflict (section,product_id) do update set sort_order=excluded.sort_order,active=excluded.active
		returning product_id`, section, id, body.SortOrder, body.Active)
}
