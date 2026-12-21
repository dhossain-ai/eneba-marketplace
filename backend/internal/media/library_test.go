package media

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
)

func TestLibraryScope(t *testing.T) {
	c := &Cloudinary{Cloud: "test-cloud", Key: "test-key", Secret: "test-secret", Client: &http.Client{Transport: transport(func(r *http.Request) (*http.Response, error) {
		if r.Method != "GET" || r.URL.Host != "api.cloudinary.com" || r.URL.Query().Get("prefix") != "keydistrict/" || r.URL.Query().Get("max_results") != "30" || r.URL.Query().Get("next_cursor") != "next+page" {
			t.Fatal("invalid library scope or pagination")
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"resources":[{"public_id":"keydistrict/covers/test","secure_url":"https://res.cloudinary.com/test-cloud/image/upload/v1/test.webp","width":2,"height":2,"format":"webp"},{"public_id":"other/test","secure_url":"https://res.cloudinary.com/test-cloud/image/upload/v1/test.webp","width":2,"height":2,"format":"webp"},{"public_id":"keydistrict/covers/bad","secure_url":"https://attacker.test/x","width":2,"height":2,"format":"webp"}],"next_cursor":"more"}`))}, nil
	})}}
	result, err := c.List(context.Background(), "next+page")
	if err != nil || len(result.Assets) != 1 || result.NextCursor != "more" {
		t.Fatal("library returned unrelated assets")
	}
}
