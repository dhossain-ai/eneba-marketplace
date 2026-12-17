package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"math/big"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

type Verifier struct {
	Issuer, Audience, JWKSURL string
	Client                    *http.Client
}
type keySet struct {
	Keys []struct{ Kid, Kty, Crv, X, Y, N, E string } `json:"keys"`
}

func (v Verifier) Verify(ctx context.Context, authorization string) (string, error) {
	if !strings.HasPrefix(authorization, "Bearer ") {
		return "", errors.New("missing bearer token")
	}
	raw := strings.TrimPrefix(authorization, "Bearer ")
	if raw == "" {
		return "", errors.New("empty token")
	}
	client := v.Client
	if client == nil {
		client = &http.Client{Timeout: 5 * time.Second}
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, v.JWKSURL, nil)
	if err != nil {
		return "", err
	}
	res, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return "", errors.New("jwks unavailable")
	}
	var set keySet
	if err = json.NewDecoder(io.LimitReader(res.Body, 65536)).Decode(&set); err != nil {
		return "", err
	}
	claims := jwt.RegisteredClaims{}
	token, err := jwt.ParseWithClaims(raw, &claims, func(t *jwt.Token) (any, error) {
		kid, _ := t.Header["kid"].(string)
		if kid == "" {
			return nil, errors.New("missing kid")
		}
		for _, k := range set.Keys {
			if k.Kid != kid {
				continue
			}
			switch t.Method.Alg() {
			case "RS256":
				if k.Kty != "RSA" {
					return nil, errors.New("wrong key type")
				}
				n, e := decode(k.N), decode(k.E)
				if n == nil || e == nil {
					return nil, errors.New("invalid key")
				}
				return &rsa.PublicKey{N: n, E: int(e.Int64())}, nil
			case "ES256":
				if k.Kty != "EC" || k.Crv != "P-256" {
					return nil, errors.New("wrong key type")
				}
				x, y := decode(k.X), decode(k.Y)
				if x == nil || y == nil {
					return nil, errors.New("invalid key")
				}
				return &ecdsa.PublicKey{Curve: elliptic.P256(), X: x, Y: y}, nil
			}
			return nil, errors.New("unsupported algorithm")
		}
		return nil, errors.New("unknown kid")
	}, jwt.WithValidMethods([]string{"RS256", "ES256"}), jwt.WithIssuer(v.Issuer), jwt.WithAudience(v.Audience), jwt.WithExpirationRequired(), jwt.WithLeeway(30*time.Second))
	if err != nil || !token.Valid || claims.Subject == "" {
		return "", errors.New("invalid token")
	}
	return claims.Subject, nil
}
func decode(s string) *big.Int {
	b, e := base64.RawURLEncoding.DecodeString(s)
	if e != nil {
		return nil
	}
	return new(big.Int).SetBytes(b)
}
