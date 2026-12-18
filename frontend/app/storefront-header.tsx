"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CartLink } from "./cart-store";
import { Icon } from "./icons";

const categories = [
  { href: "/products?kind=game_key", label: "All games", key: "kind", value: "game_key" },
  { href: "/products?platform=steam", label: "Steam", key: "platform", value: "steam" },
  { href: "/products?kind=gift_card", label: "Gift cards", key: "kind", value: "gift_card" },
  { href: "/products?sort=price_asc", label: "Deals", key: "sort", value: "price_asc" },
];

function Search({ query = "" }: { query?: string }) {
  return <form className="search" action="/products" role="search">
    <label className="sr-only" htmlFor="global-search">Search games and gift cards</label>
    <input id="global-search" name="q" key={query} defaultValue={query} placeholder="Search games, gift cards and more" />
    <button type="submit" aria-label="Search"><Icon name="search" /></button>
  </form>;
}
function CatalogSearch() {
  const params = useSearchParams();
  return <Search query={params.get("q") ?? ""} />;
}
function Navigation({ active }: { active?: URLSearchParams }) {
  return <nav className="nav shell" aria-label="Main navigation">
    {categories.map(category => <Link key={category.href} href={category.href} aria-current={active?.get(category.key) === category.value ? "page" : undefined}>{category.label}</Link>)}
  </nav>;
}
function CatalogNavigation() {
  const params = useSearchParams();
  return <Navigation active={new URLSearchParams(params.toString())} />;
}
export function StorefrontHeader() {
  const path = usePathname();
  if (path === "/admin" || path.startsWith("/admin/")) return null;
  const catalog = path === "/products";
  return <header className="site-header">
    <div className="header-main shell">
      <Link className="brand" href="/" aria-label="KeyDistrict home"><span className="brand-mark">K</span><span>KEY<span>DISTRICT</span></span></Link>
      {catalog ? <Suspense fallback={<Search />}><CatalogSearch /></Suspense> : <Search />}
      <div className="header-actions"><CartLink /></div>
    </div>
    {catalog ? <Suspense fallback={<Navigation />}><CatalogNavigation /></Suspense> : <Navigation />}
  </header>;
}
