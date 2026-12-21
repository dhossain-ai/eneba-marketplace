package media

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/png"
	"io"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"testing"
)

func TestImportURLAndNetworks(t *testing.T) {
	for _, raw := range []string{"http://example.com/image.png", "https://user:password@example.com/x", "https://example.com:8443/x", "https://127.0.0.1/x", "https://[::1]/x", "https://169.254.169.254/latest/meta-data/", "https://[::ffff:127.0.0.1]/x", "file:///etc/passwd", "https://example.com/x#fragment"} {
		if _, err := importURL(raw); err == nil {
			t.Fatalf("accepted unsafe URL %q", raw)
		}
	}
	for _, raw := range []string{"0.0.0.0", "10.0.0.1", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "192.168.1.1", "192.0.0.1", "192.0.2.1", "198.18.1.1", "198.51.100.1", "203.0.113.1", "224.0.0.1", "240.0.0.1", "::1", "fc00::1", "fe80::1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2001:db8::1", "2002:7f00:1::"} {
		if publicIP(netip.MustParseAddr(raw)) {
			t.Fatalf("allowed nonpublic IP %s", raw)
		}
	}
	for _, raw := range []string{"1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"} {
		if !publicIP(netip.MustParseAddr(raw)) {
			t.Fatal("rejected public IP")
		}
	}
}
func TestSafeDialPinsDNS(t *testing.T) {
	lookups, dials := 0, 0
	var destination string
	lookup := func(context.Context, string, string) ([]netip.Addr, error) {
		lookups++
		return []netip.Addr{netip.MustParseAddr("1.1.1.1")}, nil
	}
	dial := func(_ context.Context, _, address string) (net.Conn, error) {
		dials++
		destination = address
		return nil, errors.New("fixture stop")
	}
	_, _ = safeDial(context.Background(), "tcp", "example.com:443", lookup, dial)
	if lookups != 1 || dials != 1 || destination != "1.1.1.1:443" {
		t.Fatal("connection was not pinned to validated DNS result")
	}
	lookup = func(context.Context, string, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("1.1.1.1"), netip.MustParseAddr("127.0.0.1")}, nil
	}
	dials = 0
	if _, err := safeDial(context.Background(), "tcp", "example.com:443", lookup, dial); err == nil || dials != 0 {
		t.Fatal("mixed public/private DNS reached dialer")
	}
}
func TestImportDownloadBounds(t *testing.T) {
	var valid bytes.Buffer
	_ = png.Encode(&valid, image.NewRGBA(image.Rect(0, 0, 2, 2)))
	for _, tt := range []struct {
		name     string
		status   int
		body     []byte
		size     int64
		encoding string
		ok       bool
	}{
		{"valid", 200, valid.Bytes(), int64(valid.Len()), "", true}, {"SVG disguised as PNG", 200, []byte("<svg/>"), 6, "", false}, {"declared oversized", 200, nil, MaxBytes + 1, "", false}, {"streamed oversized", 200, make([]byte, MaxBytes+1), -1, "", false}, {"compressed", 200, valid.Bytes(), -1, "gzip", false}, {"redirect", 302, nil, 0, "", false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			calls := 0
			client := importClient(transport(func(r *http.Request) (*http.Response, error) {
				calls++
				h := http.Header{"Content-Type": {"image/png"}}
				if tt.encoding != "" {
					h.Set("Content-Encoding", tt.encoding)
				}
				if tt.status == 302 {
					h.Set("Location", "https://127.0.0.1/private")
				}
				return &http.Response{StatusCode: tt.status, Header: h, ContentLength: tt.size, Body: io.NopCloser(bytes.NewReader(tt.body)), Request: r}, nil
			}))
			_, err := download(context.Background(), "https://example.com/image.png", client)
			if (err == nil) != tt.ok || calls != 1 {
				t.Fatalf("download result ok=%t calls=%d", err == nil, calls)
			}
		})
	}
	client := importClient(transport(func(*http.Request) (*http.Response, error) { return nil, errors.New("private network details") }))
	_, err := download(context.Background(), "https://example.com/image.png", client)
	if err == nil || strings.Contains(err.Error(), "private network details") {
		t.Fatal("raw network details leaked")
	}
}
