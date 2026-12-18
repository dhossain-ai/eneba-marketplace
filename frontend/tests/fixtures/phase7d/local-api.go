// Disposable local browser QA harness. Copy into an isolated backend source directory.
// The listener and database are loopback-only; this is never a production server.
package main

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"log"
	"math/big"
	"net/http"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"keydistrict/backend/internal/auth"
	"keydistrict/backend/internal/httpapi"
)

func main() {
	db, err := pgxpool.New(context.Background(), "postgres://postgres:phase7d_disposable@127.0.0.1:55472/postgres?sslmode=disable")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		log.Fatal(err)
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/auth/v1/.well-known/jwks.json", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"keys": []any{map[string]string{"kid": "phase7d-fixture", "kty": "RSA", "n": base64.RawURLEncoding.EncodeToString(key.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(key.E)).Bytes())}}})
	})
	mux.HandleFunc("/auth/v1/token", func(w http.ResponseWriter, r *http.Request) {
		var input struct {
			Email    string
			Password string
		}
		if json.NewDecoder(r.Body).Decode(&input) != nil || input.Password != "fixture-only-password" {
			http.Error(w, "fixture login denied", 401)
			return
		}
		var id string
		switch input.Email {
		case "first@example.test":
			id = "10000000-0000-0000-0000-000000000001"
		case "second@example.test":
			id = "10000000-0000-0000-0000-000000000002"
		default:
			http.Error(w, "fixture login denied", 401)
			return
		}
		token := jwt.NewWithClaims(jwt.SigningMethodRS256, jwt.RegisteredClaims{Issuer: "phase7d-fixture", Audience: jwt.ClaimStrings{"authenticated"}, Subject: id, ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour))})
		token.Header["kid"] = "phase7d-fixture"
		signed, err := token.SignedString(key)
		if err != nil {
			http.Error(w, "fixture token error", 500)
			return
		}
		user := map[string]any{"id": id, "aud": "authenticated", "role": "authenticated", "email": input.Email, "app_metadata": map[string]any{}, "user_metadata": map[string]any{}, "created_at": time.Now().Format(time.RFC3339)}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"access_token": signed, "refresh_token": "disposable-fixture", "expires_in": 3600, "token_type": "bearer", "user": user})
	})
	mux.HandleFunc("/auth/v1/logout", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(204) })
	mux.Handle("/", (httpapi.API{DB: db, Origin: "http://localhost:3202", Auth: auth.Verifier{Issuer: "phase7d-fixture", Audience: "authenticated", JWKSURL: "http://127.0.0.1:18092/auth/v1/.well-known/jwks.json"}}).Handler())
	log.Fatal(http.ListenAndServe("127.0.0.1:18092", mux))
}
