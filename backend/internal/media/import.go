package media

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"time"
)

var ErrImport = errors.New("Use a public HTTPS image URL without credentials or redirects (port 443 only).")
var ErrTooLarge = errors.New("Choose an image no larger than 10 MiB.")
var deniedNetworks = func() []netip.Prefix {
	var result []netip.Prefix
	for _, cidr := range []string{"0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4", "2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20"} {
		result = append(result, netip.MustParsePrefix(cidr))
	}
	return result
}()

func publicIP(ip netip.Addr) bool {
	ip = ip.Unmap()
	if !ip.IsValid() || !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.Zone() != "" {
		return false
	}
	if ip.Is6() && !netip.MustParsePrefix("2000::/3").Contains(ip) {
		return false
	}
	for _, block := range deniedNetworks {
		if block.Contains(ip) {
			return false
		}
	}
	return true
}
func importURL(raw string) (*url.URL, error) {
	u, err := url.Parse(raw)
	if err != nil || len(raw) > 2048 || u.Scheme != "https" || u.User != nil || u.Hostname() == "" || u.Fragment != "" || (u.Port() != "" && u.Port() != "443") || strings.ContainsAny(u.Hostname(), "%\\") {
		return nil, ErrImport
	}
	if ip, err := netip.ParseAddr(u.Hostname()); err == nil && !publicIP(ip) {
		return nil, ErrImport
	}
	return u, nil
}

type lookupIP func(context.Context, string, string) ([]netip.Addr, error)
type dialIP func(context.Context, string, string) (net.Conn, error)

// Resolve at connection time and dial the checked IP, keeping the hostname for
// TLS validation. No second DNS lookup, proxies, or redirected requests.
func safeDial(ctx context.Context, network, address string, lookup lookupIP, dial dialIP) (net.Conn, error) {
	host, port, err := net.SplitHostPort(address)
	if err != nil || port != "443" {
		return nil, ErrImport
	}
	ips, err := lookup(ctx, "ip", host)
	if err != nil || len(ips) == 0 {
		return nil, ErrImport
	}
	for _, ip := range ips {
		if !publicIP(ip) {
			return nil, ErrImport
		}
	}
	return dial(ctx, network, net.JoinHostPort(ips[0].String(), "443"))
}
func Download(ctx context.Context, raw string) ([]byte, error) {
	dialer := &net.Dialer{Timeout: 8 * time.Second}
	transport := &http.Transport{Proxy: nil, DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
		return safeDial(ctx, network, address, net.DefaultResolver.LookupNetIP, dialer.DialContext)
	}, TLSHandshakeTimeout: 8 * time.Second, ResponseHeaderTimeout: 10 * time.Second, DisableCompression: true}
	defer transport.CloseIdleConnections()
	client := importClient(transport)
	return download(ctx, raw, client)
}
func importClient(transport http.RoundTripper) *http.Client {
	return &http.Client{Transport: transport, Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}
func download(ctx context.Context, raw string, client *http.Client) ([]byte, error) {
	u, err := importURL(raw)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, "GET", u.String(), nil)
	if err != nil {
		return nil, ErrImport
	}
	res, err := client.Do(req)
	if err != nil {
		return nil, ErrImport
	}
	defer res.Body.Close()
	if res.StatusCode != 200 || res.Header.Get("Content-Encoding") != "" {
		return nil, ErrImport
	}
	if res.ContentLength > MaxBytes {
		return nil, ErrTooLarge
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, MaxBytes+1))
	if err != nil {
		return nil, ErrImport
	}
	if len(b) > MaxBytes {
		return nil, ErrTooLarge
	}
	if err = Validate(b); err != nil {
		return nil, err
	}
	return b, nil
}
