package media

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Library struct {
	Assets     []Asset `json:"assets"`
	NextCursor string  `json:"next_cursor"`
}

func (c *Cloudinary) List(ctx context.Context, cursor string) (Library, error) {
	if !c.Configured() || len(cursor) > 512 || strings.ContainsAny(cursor, "\r\n") {
		return Library{}, ErrUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	query := url.Values{"prefix": {"keydistrict/"}, "max_results": {"30"}}
	if cursor != "" {
		query.Set("next_cursor", cursor)
	}
	req, err := http.NewRequestWithContext(ctx, "GET", "https://api.cloudinary.com/v1_1/"+c.Cloud+"/resources/image/upload?"+query.Encode(), nil)
	if err != nil {
		return Library{}, ErrUnavailable
	}
	req.SetBasicAuth(c.Key, c.Secret)
	client := c.Client
	if client == nil {
		client = &http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	res, err := client.Do(req)
	if err != nil {
		return Library{}, ErrUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return Library{}, ErrUnavailable
	}
	var response struct {
		Resources []struct {
			URL    string `json:"secure_url"`
			ID     string `json:"public_id"`
			Width  int    `json:"width"`
			Height int    `json:"height"`
			Format string `json:"format"`
		} `json:"resources"`
		NextCursor string `json:"next_cursor"`
	}
	if json.NewDecoder(io.LimitReader(res.Body, 256<<10)).Decode(&response) != nil || len(response.NextCursor) > 512 {
		return Library{}, ErrUnavailable
	}
	result := Library{Assets: []Asset{}, NextCursor: response.NextCursor}
	for _, r := range response.Resources {
		u, err := url.Parse(r.URL)
		if err != nil || u.Scheme != "https" || u.Host != "res.cloudinary.com" || u.User != nil || !strings.HasPrefix(u.Path, "/"+c.Cloud+"/image/upload/") || !strings.HasPrefix(r.ID, "keydistrict/") || len(r.URL) > 500 || r.Width < 1 || r.Height < 1 {
			continue
		}
		switch r.Format {
		case "jpg", "jpeg", "png", "webp", "svg":
		default:
			continue
		}
		result.Assets = append(result.Assets, Asset{r.URL, r.ID, r.Width, r.Height})
	}
	return result, nil
}
