package main

import (
	"context"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"keydistrict/backend/internal/auth"
	"keydistrict/backend/internal/httpapi"
	"keydistrict/backend/internal/media"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"time"
)

func main() {
	_ = godotenv.Load()
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	dbURL, projectURL, origin := os.Getenv("DATABASE_URL"), os.Getenv("SUPABASE_URL"), os.Getenv("ALLOWED_ORIGIN")
	if dbURL == "" || projectURL == "" || origin == "" {
		log.Fatal("DATABASE_URL, SUPABASE_URL and ALLOWED_ORIGIN are required")
	}
	projectURL = strings.TrimRight(projectURL, "/")
	if !strings.HasPrefix(projectURL, "https://") {
		log.Fatal("SUPABASE_URL must use HTTPS")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()
	if err = pool.Ping(ctx); err != nil {
		log.Fatal("database connection failed: ", err)
	}
	api := httpapi.API{DB: pool, Origin: origin, Auth: auth.Verifier{Issuer: projectURL + "/auth/v1", Audience: "authenticated", JWKSURL: projectURL + "/auth/v1/.well-known/jwks.json"}}
	api.Media = &media.Cloudinary{Cloud: os.Getenv("CLOUDINARY_CLOUD_NAME"), Key: os.Getenv("CLOUDINARY_API_KEY"), Secret: os.Getenv("CLOUDINARY_API_SECRET")}
	if !api.Media.Configured() {
		log.Print("Cloudinary uploads disabled: backend media configuration incomplete")
	}
	srv := &http.Server{Addr: ":" + port, Handler: api.Handler(), ReadHeaderTimeout: 5 * time.Second}
	done := make(chan os.Signal, 1)
	signal.Notify(done, os.Interrupt)
	go func() {
		<-done
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}()
	log.Printf("API listening on :%s", port)
	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
