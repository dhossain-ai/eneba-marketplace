package main

import (
	"context"
	"encoding/json"
	"github.com/jackc/pgx/v5"
	"net/url"
	"os"
	"strings"
	"testing"
)

func fixtureEntries() []entry {
	return []entry{
		{Table: "products", ID: "90000000-0000-0000-0000-000000000001", OldURL: "/covers/original.webp", NewURL: "https://res.cloudinary.com/test/image/upload/cover.webp"},
		{Table: "home_banners", ID: "90000000-0000-0000-0000-000000000002", OldURL: "/banners/original.webp", NewURL: "https://res.cloudinary.com/test/image/upload/banner.webp"},
	}
}
func TestPlanValidation(t *testing.T) {
	for _, mutate := range []func(*entry){func(e *entry) { e.Table = "profiles" }, func(e *entry) { e.ID = "invalid" }, func(e *entry) { e.NewURL = "" }, func(e *entry) { e.OldURL = "/icons/logo.svg" }} {
		entries := fixtureEntries()
		mutate(&entries[0])
		if _, err := migrationSQL(entries, false); err == nil {
			t.Fatal("accepted invalid plan")
		}
	}
	entries := fixtureEntries()
	entries[0].OldURL = "/covers/quote'$kd_media$.webp"
	sql, err := migrationSQL(entries, false)
	if err != nil || !strings.Contains(sql, "do $kd_mediax$") || !strings.Contains(sql, "quote''") {
		t.Fatal("unsafe SQL quoting")
	}
}

// This optional test creates only minimal tables in an explicitly supplied fresh
// loopback database. Never point it at a marketplace database.
func TestPlanRoundTrip(t *testing.T) {
	dsn := os.Getenv("KEYDISTRICT_MEDIA_PLAN_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires fresh isolated loopback database")
	}
	u, err := url.Parse(dsn)
	if err != nil || (u.Hostname() != "127.0.0.1" && u.Hostname() != "localhost") {
		t.Fatal("plan test requires loopback")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	_, err = db.Exec(ctx, `create table public.products(id uuid primary key,artwork_url text);create table public.home_banners(id uuid primary key,image_url text)`)
	if err != nil {
		t.Fatal(err)
	}
	entries := fixtureEntries()
	for _, e := range entries {
		field := "artwork_url"
		if e.Table == "home_banners" {
			field = "image_url"
		}
		_, err = db.Exec(ctx, "insert into public."+e.Table+"(id,"+field+") values($1,$2)", e.ID, e.OldURL)
		if err != nil {
			t.Fatal(err)
		}
	}
	execute := func(rollback bool, wantError bool) {
		sql, err := migrationSQL(entries, rollback)
		if err != nil {
			t.Fatal(err)
		}
		_, err = db.Exec(ctx, sql)
		if (err != nil) != wantError {
			t.Fatalf("rollback=%t expected error=%t got %v", rollback, wantError, err)
		}
		if err != nil {
			_, _ = db.Exec(ctx, "rollback")
		}
	}
	check := func(want string) {
		var actual string
		if err := db.QueryRow(ctx, "select artwork_url from public.products where id=$1", entries[0].ID).Scan(&actual); err != nil || actual != want {
			t.Fatalf("unexpected image reference %q", actual)
		}
	}
	execute(false, false)
	check(entries[0].NewURL)
	execute(true, false)
	check(entries[0].OldURL)
	_, _ = db.Exec(ctx, "update public.home_banners set image_url='/banners/concurrent-edit.webp'")
	execute(false, true)
	check(entries[0].OldURL) // Earlier product update rolled back too.
	_, _ = db.Exec(ctx, "update public.home_banners set image_url=$1", entries[1].OldURL)
	execute(false, false)
	_, _ = db.Exec(ctx, "update public.home_banners set image_url='/banners/later-edit.webp'")
	execute(true, true)
	check(entries[0].NewURL) // Failed rollback preserves all current references.
}

func TestPreparedProductionPlan(t *testing.T) {
	dsn, path := os.Getenv("KEYDISTRICT_MEDIA_PREPARED_TEST_DATABASE_URL"), os.Getenv("KEYDISTRICT_MEDIA_PLAN_MANIFEST")
	if dsn == "" || path == "" {
		t.Skip("requires prepared manifest and fresh loopback database")
	}
	u, err := url.Parse(dsn)
	if err != nil || (u.Hostname() != "localhost" && u.Hostname() != "127.0.0.1") {
		t.Fatal("requires loopback database")
	}
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var entries []entry
	if json.Unmarshal(b, &entries) != nil || len(entries) == 0 {
		t.Fatal("invalid prepared manifest")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	_, err = db.Exec(ctx, `create table public.products(id uuid primary key,artwork_url text);create table public.home_banners(id uuid primary key,image_url text)`)
	if err != nil {
		t.Fatal(err)
	}
	field := func(e entry) string {
		if e.Table == "products" {
			return "artwork_url"
		}
		if e.Table == "home_banners" {
			return "image_url"
		}
		t.Fatal("unexpected table")
		return ""
	}
	for _, e := range entries {
		_, err = db.Exec(ctx, "insert into public."+e.Table+"(id,"+field(e)+") values($1,$2)", e.ID, e.OldURL)
		if err != nil {
			t.Fatal(err)
		}
	}
	check := func(forward bool) {
		for _, e := range entries {
			var actual string
			err := db.QueryRow(ctx, "select "+field(e)+" from public."+e.Table+" where id=$1", e.ID).Scan(&actual)
			want := e.OldURL
			if forward {
				want = e.NewURL
			}
			if err != nil || actual != want {
				t.Fatal("prepared plan reference mismatch")
			}
		}
	}
	for _, step := range []struct {
		suffix  string
		forward bool
	}{{".sql", true}, {".rollback.sql", false}} {
		sql, err := os.ReadFile(path + step.suffix)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec(ctx, string(sql)); err != nil {
			t.Fatal(err)
		}
		check(step.forward)
	}
	t.Logf("Prepared forward and rollback SQL verified against %d isolated artwork rows", len(entries))
}
