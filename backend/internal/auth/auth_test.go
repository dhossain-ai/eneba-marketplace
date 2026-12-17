package auth

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"github.com/golang-jwt/jwt/v5"
	"math/big"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestVerify(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	jwks := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []any{map[string]string{"kid": "test", "kty": "RSA", "n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes())}}})
	}))
	defer jwks.Close()
	v := Verifier{Issuer: "https://example.test/auth/v1", Audience: "authenticated", JWKSURL: jwks.URL}
	sign := func(exp time.Time) string {
		t.Helper()
		token := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.RegisteredClaims{Issuer: v.Issuer, Audience: jwt.ClaimStrings{v.Audience}, Subject: "00000000-0000-0000-0000-000000000001", ExpiresAt: jwt.NewNumericDate(exp)})
		token.Header["kid"] = "test"
		s, e := token.SignedString(key)
		if e != nil {
			t.Fatal(e)
		}
		return s
	}
	cases := []struct {
		name, authorization string
		valid               bool
	}{{"missing", "", false}, {"invalid", "Bearer bad", false}, {"expired", "Bearer " + sign(time.Now().Add(-time.Hour)), false}, {"valid", "Bearer " + sign(time.Now().Add(time.Hour)), true}}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := v.Verify(context.Background(), tc.authorization)
			if (err == nil) != tc.valid {
				t.Fatalf("valid=%v error=%v", tc.valid, err)
			}
		})
	}
}
