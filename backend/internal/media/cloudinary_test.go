package media

import (
	"bytes"
	"context"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"
)

type transport func(*http.Request) (*http.Response, error)

func (f transport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }
func TestValidate(t *testing.T) {
	webp, err := os.ReadFile("../../../frontend/public/covers/nebula-quest-demo.webp")
	if err != nil {
		t.Fatal(err)
	}
	if err = Validate(webp); err != nil {
		t.Fatal(err)
	}
	var pngBytes, jpegBytes, wide bytes.Buffer
	_ = png.Encode(&pngBytes, image.NewRGBA(image.Rect(0, 0, 2, 2)))
	_ = jpeg.Encode(&jpegBytes, image.NewRGBA(image.Rect(0, 0, 2, 2)), nil)
	_ = png.Encode(&wide, image.NewRGBA(image.Rect(0, 0, 13000, 1)))
	for _, b := range [][]byte{pngBytes.Bytes(), jpegBytes.Bytes()} {
		if err := Validate(b); err != nil {
			t.Fatal(err)
		}
	}
	for _, b := range [][]byte{nil, []byte(`<svg xmlns="http://www.w3.org/2000/svg"/>`), []byte("fake.jpg"), make([]byte, MaxBytes+1), wide.Bytes(), pngBytes.Bytes()[:len(pngBytes.Bytes())-15]} {
		if Validate(b) == nil {
			t.Fatal("accepted invalid raster image")
		}
	}
}
func TestUpload(t *testing.T) {
	calls := 0
	c := &Cloudinary{Cloud: "test-cloud", Key: "test-key", Secret: "test-secret", Client: &http.Client{Transport: transport(func(r *http.Request) (*http.Response, error) {
		calls++
		if r.URL.String() != "https://api.cloudinary.com/v1_1/test-cloud/image/upload" {
			t.Fatal("unexpected destination")
		}
		key, secret, ok := r.BasicAuth()
		if !ok || key != "test-key" || secret != "test-secret" {
			t.Fatal("missing server authentication")
		}
		if err := r.ParseMultipartForm(MaxBytes); err != nil {
			t.Fatal(err)
		}
		defer r.MultipartForm.RemoveAll()
		if r.FormValue("folder") != "keydistrict/covers" || r.FormValue("overwrite") != "false" {
			t.Fatal("unsafe upload parameters")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"secure_url":"https://res.cloudinary.com/test-cloud/image/upload/v1/cover.png","public_id":"keydistrict/covers/test","width":2,"height":2}`))}, nil
	})}}
	if _, err := c.Upload(context.Background(), []byte("fixture"), "covers"); err != nil {
		t.Fatal(err)
	}
	if _, err := c.Upload(context.Background(), nil, "../bad"); err == nil {
		t.Fatal("accepted invalid kind")
	}
	if calls != 1 {
		t.Fatal("unexpected provider call")
	}
	for _, body := range []string{`{"secure_url":"http://res.cloudinary.com/test-cloud/image/upload/a","public_id":"a","width":2,"height":2}`, `{"secure_url":"https://attacker.test/a","public_id":"a","width":2,"height":2}`, `{"secure_url":"https://res.cloudinary.com/other/image/upload/a","public_id":"a","width":2,"height":2}`, `invalid`} {
		c.Client.Transport = transport(func(*http.Request) (*http.Response, error) {
			return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body))}, nil
		})
		if _, err := c.Upload(context.Background(), nil, "covers"); err != ErrUnavailable {
			t.Fatal("accepted unsafe provider response")
		}
	}
	c.Client.Transport = transport(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 401, Body: io.NopCloser(strings.NewReader("private provider error"))}, nil
	})
	if _, err := c.Upload(context.Background(), nil, "covers"); err != ErrUnavailable {
		t.Fatal("provider error not sanitized")
	}
}
