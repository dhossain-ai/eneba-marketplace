package httpapi

import (
	"bytes"
	"fmt"
	"image"
	"image/png"
	"io"
	"keydistrict/backend/internal/media"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

type mediaTransport func(*http.Request) (*http.Response, error)

func (f mediaTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func testMedia() *media.Cloudinary {
	var counter atomic.Int64
	return &media.Cloudinary{Cloud: "test-cloud", Key: "test-key", Secret: "test-secret", Client: &http.Client{Transport: mediaTransport(func(r *http.Request) (*http.Response, error) {
		if r.Method == "GET" {
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"resources":[{"secure_url":"https://res.cloudinary.com/test-cloud/image/upload/v1/library.webp","public_id":"keydistrict/covers/library","width":2,"height":2,"format":"webp"}]}`))}, nil
		}
		body := fmt.Sprintf(`{"secure_url":"https://res.cloudinary.com/test-cloud/image/upload/v1/test-%d.png","public_id":"test","width":2,"height":2}`, counter.Add(1))
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}}
}
func imageRequest(b []byte, kind string) *http.Request {
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	f, _ := form.CreateFormFile("file", "spoofed.svg")
	_, _ = f.Write(b)
	_ = form.WriteField("kind", kind)
	_ = form.Close()
	r := httptest.NewRequest("POST", "/api/v1/admin/media/images", &body)
	r.Header.Set("Content-Type", form.FormDataContentType())
	return r
}
func TestAdminUploadValidation(t *testing.T) {
	var valid bytes.Buffer
	_ = png.Encode(&valid, image.NewRGBA(image.Rect(0, 0, 2, 2)))
	a := API{Media: testMedia()}
	for _, tt := range []struct {
		b      []byte
		kind   string
		status int
	}{{valid.Bytes(), "covers", 201}, {valid.Bytes(), "banners", 201}, {[]byte("<svg/>"), "covers", 422}, {valid.Bytes(), "invalid", 422}, {make([]byte, media.MaxBytes+1), "covers", 413}} {
		w := httptest.NewRecorder()
		a.adminUploadImage(w, imageRequest(tt.b, tt.kind))
		if w.Code != tt.status {
			t.Fatalf("want %d got %d", tt.status, w.Code)
		}
	}
	a.Media = nil
	w := httptest.NewRecorder()
	a.adminUploadImage(w, imageRequest(valid.Bytes(), "covers"))
	if w.Code != 503 {
		t.Fatal("missing configuration should disable uploads")
	}
	a.Media = testMedia()
	a.Media.Client.Transport = mediaTransport(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 401, Body: io.NopCloser(strings.NewReader("private provider credential error"))}, nil
	})
	w = httptest.NewRecorder()
	a.adminUploadImage(w, imageRequest(valid.Bytes(), "covers"))
	if w.Code != 502 || strings.Contains(w.Body.String(), "private provider") {
		t.Fatal("provider failure was not sanitized")
	}
	w = httptest.NewRecorder()
	a.adminUploadImage(w, imageRequest(make([]byte, media.MaxBytes+(128<<10)), "covers"))
	if w.Code != 413 {
		t.Fatal("total request limit not enforced")
	}
}
