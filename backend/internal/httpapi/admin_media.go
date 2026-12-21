package httpapi

import (
	"errors"
	"io"
	"keydistrict/backend/internal/media"
	"net/http"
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
