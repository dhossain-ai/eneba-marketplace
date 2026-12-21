package httpapi

import (
	"errors"
	"io"
	"keydistrict/backend/internal/media"
	"net/http"
	"net/url"
)

func (a API) adminUploadImage(w http.ResponseWriter, r *http.Request) {
	if !a.Media.Configured() {
		cartError(w, 503, "MEDIA_UNAVAILABLE", "Image uploads are not configured. Contact the administrator.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, media.MaxBytes+(64<<10))
	if err := r.ParseMultipartForm(media.MaxBytes); err != nil {
		var large *http.MaxBytesError
		if errors.As(err, &large) {
			cartError(w, 413, "IMAGE_TOO_LARGE", "Choose an image no larger than 10 MiB.")
		} else {
			cartError(w, 400, "INVALID_UPLOAD", "Send one image using multipart form data.")
		}
		return
	}
	defer r.MultipartForm.RemoveAll()
	kind := r.FormValue("kind")
	if kind != "covers" && kind != "banners" {
		cartError(w, 422, "INVALID_UPLOAD", "Choose product cover or homepage banner.")
		return
	}
	files := r.MultipartForm.File["file"]
	if len(files) != 1 || len(r.MultipartForm.File) != 1 {
		cartError(w, 400, "INVALID_UPLOAD", "Choose exactly one image.")
		return
	}
	f, err := files[0].Open()
	if err != nil {
		cartError(w, 400, "INVALID_UPLOAD", "Unable to read the selected image.")
		return
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, media.MaxBytes+1))
	if err != nil {
		cartError(w, 400, "INVALID_UPLOAD", "Unable to read the selected image.")
		return
	}
	if len(b) > media.MaxBytes {
		cartError(w, 413, "IMAGE_TOO_LARGE", "Choose an image no larger than 10 MiB.")
		return
	}
	if err = media.Validate(b); err != nil {
		cartError(w, 422, "INVALID_IMAGE", err.Error())
		return
	}
	asset, err := a.Media.Upload(r.Context(), b, kind)
	if err != nil {
		cartError(w, 502, "UPLOAD_FAILED", "The image service could not complete the upload. Please try again.")
		return
	}
	write(w, 201, map[string]any{"data": asset})
}

func (a API) adminImportImage(w http.ResponseWriter, r *http.Request) {
	if !a.Media.Configured() {
		cartError(w, 503, "MEDIA_UNAVAILABLE", "Image imports are not configured.")
		return
	}
	var body *struct {
		URL  string `json:"url"`
		Kind string `json:"kind"`
	}
	if !adminReadBody(w, r, &body) {
		return
	}
	if body.Kind != "covers" && body.Kind != "banners" {
		cartError(w, 422, "INVALID_IMPORT", "Choose product cover or homepage banner.")
		return
	}
	b, err := media.Download(r.Context(), body.URL)
	if err != nil {
		status := 422
		if errors.Is(err, media.ErrTooLarge) {
			status = 413
		}
		cartError(w, status, "IMPORT_FAILED", err.Error())
		return
	}
	asset, err := a.Media.Upload(r.Context(), b, body.Kind)
	if err != nil {
		cartError(w, 502, "UPLOAD_FAILED", "The image service could not store the image. Please try again.")
		return
	}
	write(w, 201, map[string]any{"data": asset})
}
func (a API) adminMediaLibrary(w http.ResponseWriter, r *http.Request) {
	if !a.Media.Configured() {
		cartError(w, 503, "MEDIA_UNAVAILABLE", "The media library is not configured.")
		return
	}
	q, err := url.ParseQuery(r.URL.RawQuery)
	if err != nil || len(q) > 1 || len(q["cursor"]) > 1 || len(q.Get("cursor")) > 512 || (len(q) == 1 && !q.Has("cursor")) {
		cartError(w, 400, "INVALID_PARAMETERS", "Invalid library cursor.")
		return
	}
	library, err := a.Media.List(r.Context(), q.Get("cursor"))
	if err != nil {
		cartError(w, 502, "LIBRARY_UNAVAILABLE", "Unable to load the media library. Please try again.")
		return
	}
	write(w, 200, map[string]any{"data": library})
}
