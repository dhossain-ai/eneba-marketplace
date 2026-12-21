// migrate-media prepares a reviewable, guarded SQL plan; it never writes the database.
package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"github.com/jackc/pgx/v5"
	"github.com/joho/godotenv"
	"io"
	"keydistrict/backend/internal/media"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

type entry struct{ Table, ID, OldURL, NewURL, SHA256 string }

func quote(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }

// migrationSQL protects both directions against overwriting a concurrent edit.
func migrationSQL(entries []entry, rollback bool) (string, error) {
	var sql strings.Builder
	sql.WriteString("-- Requires owner approval. Abort the whole transaction on any stale reference.\nbegin;\nset local standard_conforming_strings=on;\n")
	for _, e := range entries {
		field, prefix := "artwork_url", "/covers/"
		switch e.Table {
		case "products":
		case "home_banners":
			field, prefix = "image_url", "/banners/"
		default:
			return "", fmt.Errorf("unsupported artwork table")
		}
		if !regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`).MatchString(e.ID) || !strings.HasPrefix(e.OldURL, prefix) || !strings.HasPrefix(e.NewURL, "https://res.cloudinary.com/") {
			return "", fmt.Errorf("incomplete or invalid artwork manifest")
		}
		before, after := e.OldURL, e.NewURL
		if rollback {
			before, after = after, before
		}
		// Choose a block delimiter absent from every value, including quoted URLs.
		delimiter := "$kd_media$"
		for strings.Contains(before+after+e.ID, delimiter) {
			delimiter = strings.TrimSuffix(delimiter, "$") + "x$"
		}
		fmt.Fprintf(&sql, "do %s begin\n update public.%s set %s=%s where id=%s::uuid and %s=%s;\n if not found then raise exception 'Artwork changed since migration preparation'; end if;\nend %s;\n", delimiter, e.Table, field, quote(after), quote(e.ID), field, quote(before), delimiter)
	}
	sql.WriteString("commit;\n")
	return sql.String(), nil
}
func run() error {
	upload := flag.Bool("upload", false, "Upload referenced local assets; never update database")
	root := flag.String("assets", "../frontend/public", "Local public assets directory")
	out := flag.String("out", "../.cache/cloudinary-migration.json", "Private resumable manifest")
	flag.Parse()
	_ = godotenv.Load()
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Minute)
	defer cancel()
	db, err := pgx.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return fmt.Errorf("database connection unavailable")
	}
	defer db.Close(ctx)
	tx, err := db.BeginTx(ctx, pgx.TxOptions{AccessMode: pgx.ReadOnly})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	rows, err := tx.Query(ctx, `select 'products',id::text,artwork_url from public.products where artwork_url like '/covers/%' union all select 'home_banners',id::text,image_url from public.home_banners where image_url like '/banners/%' order by 1,2`)
	if err != nil {
		return fmt.Errorf("asset inventory query failed")
	}
	var entries []entry
	for rows.Next() {
		var e entry
		if err = rows.Scan(&e.Table, &e.ID, &e.OldURL); err != nil {
			return err
		}
		entries = append(entries, e)
	}
	rows.Close()
	if rows.Err() != nil {
		return fmt.Errorf("asset inventory failed")
	}
	_ = tx.Rollback(ctx)
	client := &media.Cloudinary{Cloud: os.Getenv("CLOUDINARY_CLOUD_NAME"), Key: os.Getenv("CLOUDINARY_API_KEY"), Secret: os.Getenv("CLOUDINARY_API_SECRET")}
	if *upload && !client.Configured() {
		return fmt.Errorf("configure backend Cloudinary environment variables privately first")
	}
	var previous []entry
	if b, e := os.ReadFile(*out); e == nil {
		if json.Unmarshal(b, &previous) != nil {
			return fmt.Errorf("invalid existing manifest")
		}
	}
	cache := map[string]entry{}
	for _, e := range previous {
		cache[e.Table+e.ID] = e
	}
	uploaded := map[string]string{}
	for i := range entries {
		e := &entries[i]
		kind := "covers"
		if e.Table == "home_banners" {
			kind = "banners"
		}
		// Only flat, repository-owned artwork paths; no external URLs or path traversal.
		name := strings.TrimPrefix(e.OldURL, "/"+kind+"/")
		if name == "" || strings.ContainsAny(name, "/\\") || name == ".." {
			return fmt.Errorf("unsupported local artwork path")
		}
		b, err := os.ReadFile(filepath.Join(*root, kind, name))
		if err != nil {
			return fmt.Errorf("referenced local asset missing: %s", e.OldURL)
		}
		sum := sha256.Sum256(b)
		e.SHA256 = hex.EncodeToString(sum[:])
		if !*upload {
			continue
		}
		prior := cache[e.Table+e.ID]
		if prior.OldURL == e.OldURL && prior.SHA256 == e.SHA256 && strings.HasPrefix(prior.NewURL, "https://res.cloudinary.com/"+client.Cloud+"/image/upload/") {
			e.NewURL = prior.NewURL
		}
		if e.NewURL == "" {
			e.NewURL = uploaded[kind+e.SHA256]
		}
		if e.NewURL == "" {
			asset, err := client.Upload(ctx, b, kind)
			if err != nil {
				return fmt.Errorf("upload failed for %s; provider details suppressed", e.OldURL)
			}
			e.NewURL = asset.URL
		}
		// Accounts may optimize even an untransformed delivery URL. Explicitly
		// request the stored original for exact-byte migration verification.
		if !strings.Contains(e.NewURL, "/image/upload/fl_original/") {
			e.NewURL = strings.Replace(e.NewURL, "/image/upload/", "/image/upload/fl_original/", 1)
		}
		// Verify exact original bytes before preparing any database replacement.
		req, _ := http.NewRequestWithContext(ctx, "GET", e.NewURL, nil)
		res, err := (&http.Client{Timeout: 30 * time.Second}).Do(req)
		if err != nil {
			return fmt.Errorf("CDN verification failed")
		}
		actual, readErr := io.ReadAll(io.LimitReader(res.Body, int64(len(b))+1))
		res.Body.Close()
		actualSum := sha256.Sum256(actual)
		if res.StatusCode != 200 || readErr != nil || actualSum != sum {
			return fmt.Errorf("CDN byte verification failed for %s", e.OldURL)
		}
		uploaded[kind+e.SHA256] = e.NewURL
		// Checkpoint every verified upload so interruption can resume without reuploading.
		bmanifest, _ := json.MarshalIndent(entries, "", "  ")
		if err = os.MkdirAll(filepath.Dir(*out), 0700); err != nil {
			return err
		}
		if err = os.WriteFile(*out, bmanifest, 0600); err != nil {
			return err
		}
	}
	if !*upload {
		fmt.Printf("Dry run: %d referenced local artwork rows; no uploads or database changes. Use -upload to prepare the verified manifest.\n", len(entries))
		return nil
	}
	forward, err := migrationSQL(entries, false)
	if err != nil {
		return err
	}
	rollback, err := migrationSQL(entries, true)
	if err != nil {
		return err
	}
	if err = os.WriteFile(*out+".sql", []byte(forward), 0600); err != nil {
		return err
	}
	if err = os.WriteFile(*out+".rollback.sql", []byte(rollback), 0600); err != nil {
		return err
	}
	fmt.Printf("Verified %d artwork rows; manifest, guarded migration and rollback SQL prepared at %s. No database changes. Local assets preserved.\n", len(entries), *out)
	return nil
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
