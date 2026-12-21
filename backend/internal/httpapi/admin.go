package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

func (a API) adminRoutes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /media/images", a.adminUploadImage)
	mux.HandleFunc("POST /media/import", a.adminImportImage)
	mux.HandleFunc("GET /media/images", a.adminMediaLibrary)
	mux.HandleFunc("GET /check", func(w http.ResponseWriter, r *http.Request) {
		write(w, 200, map[string]any{"data": map[string]bool{"admin": true}})
	})
	mux.HandleFunc("GET /overview", a.adminOverview)
	mux.HandleFunc("GET /classifications", a.adminClassifications)
	mux.HandleFunc("GET /products", a.adminProducts)
	mux.HandleFunc("POST /products", a.saveAdminProduct)
	mux.HandleFunc("PUT /products/{id}", a.saveAdminProduct)
	mux.HandleFunc("GET /sellers", a.adminSellers)
	mux.HandleFunc("POST /sellers", a.saveAdminSeller)
	mux.HandleFunc("PUT /sellers/{id}", a.saveAdminSeller)
	mux.HandleFunc("GET /offers", a.adminOffers)
	mux.HandleFunc("POST /offers", a.createAdminOffer)
	mux.HandleFunc("PUT /offers/{id}", a.updateAdminOffer)
	mux.HandleFunc("GET /offers/{id}/keys", a.adminKeyCounts)
	mux.HandleFunc("POST /offers/{id}/keys", a.importAdminKeys)
	mux.HandleFunc("GET /orders", a.adminOrders)
	mux.HandleFunc("GET /home/banners", a.adminBanners)
	mux.HandleFunc("POST /home/banners", a.saveAdminBanner)
	mux.HandleFunc("PUT /home/banners/{id}", a.saveAdminBanner)
	mux.HandleFunc("GET /home/{section}", a.adminHomeProducts)
	mux.HandleFunc("PUT /home/{section}/{id}", a.saveAdminHomeProduct)

	routes := http.StripPrefix("/api/v1/admin", mux)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sub, ok := a.cartActor(w, r)
		if !ok {
			return
		}
		var allowed bool
		err := a.DB.QueryRow(r.Context(),
			"select exists(select 1 from public.profiles where id=$1 and role='admin')", sub).Scan(&allowed)
		if err != nil {
			adminDBError(w, err)
			return
		}
		if !allowed {
			cartError(w, 403, "FORBIDDEN", "Admin role required")
			return
		}
		routes.ServeHTTP(w, r)
	})
}

func adminDBError(w http.ResponseWriter, err error) {
	var dbErr *pgconn.PgError
	if errors.Is(err, pgx.ErrNoRows) {
		cartError(w, 404, "NOT_FOUND", "Record not found")
		return
	}
	if errors.As(err, &dbErr) {
		switch dbErr.Code {
		case "23505":
			cartError(w, 409, "DUPLICATE", "A record or demonstration key already exists")
			return
		case "23503", "23514":
			cartError(w, 422, "INVALID_INPUT", "A referenced record or field is invalid")
			return
		}
	}
	cartError(w, 503, "DATABASE_UNAVAILABLE", "Administrative data is unavailable")
}

func adminReadBody[T any](w http.ResponseWriter, r *http.Request, body **T) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32<<10))
	decoder.DisallowUnknownFields()
	var extra any
	if decoder.Decode(body) != nil || *body == nil || !errors.Is(decoder.Decode(&extra), io.EOF) {
		cartError(w, 400, "INVALID_REQUEST", "Expected one JSON object with supported fields")
		return false
	}
	return true
}

func adminID(w http.ResponseWriter, r *http.Request) (string, bool) {
	id := r.PathValue("id")
	if !cartUUID.MatchString(id) {
		cartError(w, 400, "INVALID_PARAMETERS", "Invalid record ID")
		return "", false
	}
	return id, true
}

func (a API) adminJSON(w http.ResponseWriter, r *http.Request, query string, args ...any) {
	var data json.RawMessage
	if err := a.DB.QueryRow(r.Context(), query, args...).Scan(&data); err != nil {
		adminDBError(w, err)
		return
	}
	write(w, 200, map[string]any{"data": data})
}

func (a API) adminSave(w http.ResponseWriter, r *http.Request, query string, args ...any) {
	var id string
	if err := a.DB.QueryRow(r.Context(), query, args...).Scan(&id); err != nil {
		adminDBError(w, err)
		return
	}
	status := http.StatusOK
	if r.Method == http.MethodPost {
		status = http.StatusCreated
	}
	write(w, status, map[string]any{"data": map[string]string{"id": id}})
}

func adminText(value string, min, max int) bool {
	n := utf8.RuneCountInString(value)
	return n >= min && n <= max && !strings.ContainsRune(value, 0)
}

var (
	adminSlug = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)
	// The storefront interpolates banner artwork in a CSS url() string.
	adminLocalAsset  = regexp.MustCompile(`^/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif|gif|svg)$`)
	adminRemoteAsset = regexp.MustCompile(`^https://[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)+(?:/[a-zA-Z0-9._~%/@=+&?,:-]*)?$`)
	adminTarget      = regexp.MustCompile(`^/(?:products(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?)?$`)
)

func adminArtwork(value *string) bool {
	return value == nil || (len(*value) <= 500 && (adminLocalAsset.MatchString(*value) || adminRemoteAsset.MatchString(*value)))
}
