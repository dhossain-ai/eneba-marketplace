package media

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	_ "golang.org/x/image/webp"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const MaxBytes = 10 << 20

var ErrUnavailable = errors.New("image service unavailable")
var cloudName = regexp.MustCompile(`^[a-zA-Z0-9_-]+$`)

type Asset struct {
	URL      string `json:"url"`
	PublicID string `json:"public_id"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
}
type Cloudinary struct {
	Cloud, Key, Secret string
	Client             *http.Client
}

func (c *Cloudinary) Configured() bool {
	return c != nil && cloudName.MatchString(c.Cloud) && c.Key != "" && c.Secret != ""
}

// Validate decodes raster content rather than trusting filenames or browser MIME types.
func Validate(b []byte) error {
	if len(b) == 0 || len(b) > MaxBytes {
		return errors.New("Choose an image no larger than 10 MiB.")
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(b))
	if err != nil || (format != "jpeg" && format != "png" && format != "webp") {
		return errors.New("Choose a valid JPEG, PNG or WebP image.")
	}
	if cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 12000 || cfg.Height > 12000 || int64(cfg.Width)*int64(cfg.Height) > 25000000 {
		return errors.New("Image dimensions exceed 12,000 pixels per side or 25 megapixels.")
	}
	if _, _, err = image.Decode(bytes.NewReader(b)); err != nil {
		return errors.New("The image is damaged or incomplete.")
	}
	return nil
}

// Upload sends credentials only to the fixed HTTPS provider endpoint. Replacements
// receive new IDs; no existing asset is overwritten or deleted.
func (c *Cloudinary) Upload(ctx context.Context, b []byte, kind string) (Asset, error) {
	if !c.Configured() || (kind != "covers" && kind != "banners") {
		return Asset{}, ErrUnavailable
	}
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	// Retain the detected source extension for provider file metadata.
	ext := "image"
	if _, format, err := image.DecodeConfig(bytes.NewReader(b)); err == nil {
		ext = "image." + format
	} else if bytes.Contains(b[:min(len(b), 512)], []byte("<svg")) {
		ext = "image.svg"
	}
	part, err := w.CreateFormFile("file", ext)
	if err != nil {
		return Asset{}, ErrUnavailable
	}
	if _, err = part.Write(b); err != nil {
		return Asset{}, ErrUnavailable
	}
	_ = w.WriteField("folder", "keydistrict/"+kind)
	_ = w.WriteField("overwrite", "false")
	_ = w.Close()
	ctx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, "POST", "https://api.cloudinary.com/v1_1/"+c.Cloud+"/image/upload", &body)
	if err != nil {
		return Asset{}, ErrUnavailable
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	req.SetBasicAuth(c.Key, c.Secret)
	client := c.Client
	if client == nil {
		client = &http.Client{Timeout: 60 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	res, err := client.Do(req)
	if err != nil {
		return Asset{}, ErrUnavailable
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return Asset{}, ErrUnavailable
	}
	var result struct {
		URL    string `json:"secure_url"`
		ID     string `json:"public_id"`
		Width  int    `json:"width"`
		Height int    `json:"height"`
	}
	if json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&result) != nil {
		return Asset{}, ErrUnavailable
	}
	u, err := url.Parse(result.URL)
	if err != nil || u.Scheme != "https" || u.Host != "res.cloudinary.com" || u.User != nil || !strings.HasPrefix(u.Path, "/"+c.Cloud+"/image/upload/") || len(result.URL) > 500 || result.ID == "" || result.Width < 1 || result.Height < 1 {
		return Asset{}, ErrUnavailable
	}
	return Asset{result.URL, result.ID, result.Width, result.Height}, nil
}

func (c *Cloudinary) String() string { return fmt.Sprintf("Cloudinary(configured=%t)", c.Configured()) }
