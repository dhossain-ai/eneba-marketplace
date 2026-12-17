"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "../cart-store";
import { Products, Sellers, Offers } from "./catalog";
import { Inventory, Orders, Overview } from "./operations";
import { Homepage } from "./homepage";
import "./admin.css";

const sections = [
  ["overview", "Overview", Overview],
  ["products", "Products", Products],
  ["sellers", "Sellers", Sellers],
  ["offers", "Offers", Offers],
  ["inventory", "Digital key inventory", Inventory],
  ["orders", "Orders", Orders],
  ["homepage", "Homepage management", Homepage],
] as const;

export function AdminDashboard() {
  const { session, loading, request } = useCart();
  const [section, setSection] = useState("overview");
  const [access, setAccess] = useState<{ request: typeof request; message: string }>();
  const [retry, setRetry] = useState(0);
  const selected = sections.find(([id]) => id === section) ?? sections[0];
  const [, title, Screen] = selected;

  useEffect(() => {
    const readHash = () => setSection(window.location.hash.slice(1) || "overview");
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void request("/admin/check").then(
      () => { if (active) setAccess({ request, message: "" }); },
      (error: Error) => { if (active) setAccess({ request, message: error.message }); },
    );
    return () => { active = false; };
  }, [session, request, retry]);

  return <div className="kd-admin">
    <header className="admin-header">
      <div className="shell">
        <Link className="brand" href="/" aria-label="KeyDistrict storefront">
          <span className="brand-mark" aria-hidden="true">K<span>✦</span></span>
          <span>KEY<span>DISTRICT</span></span>
        </Link>
        <Link href="/" className="admin-back">Back to storefront <span aria-hidden="true">↗</span></Link>
      </div>
    </header>
    {!session || access?.request !== request || access.message ? <main className="shell admin-gate">
      <h1>Marketplace admin</h1>
      {!session && loading ? <p role="status">Checking your session…</p>
        : !session ? <><p>Sign in with an administrator account to continue.</p>
          <Link className="admin-button primary" href="/account?next=%2Fadmin">Sign in</Link></>
        : access?.request !== request ? <p role="status">Checking administrator access…</p>
        : <><p role="alert">{access.message}</p><div className="admin-actions">
          <button type="button" className="admin-button" onClick={() => { setAccess(undefined); setRetry(retry + 1); }}>Retry</button>
          <Link href="/account" className="admin-button">My account</Link>
        </div></>}
    </main> : <div className="shell admin-layout" key={session.user.id}>
      <aside className="admin-sidebar">
        <p>Marketplace admin</p>
        <nav aria-label="Admin navigation">
          {sections.map(([id, label]) => <a key={id} href={`#${id}`}
            aria-current={selected[0] === id ? "page" : undefined}>{label}</a>)}
        </nav>
      </aside>
      <main className="admin-main">
        <h1>{title}</h1>
        <Screen />
      </main>
    </div>}
  </div>;
}
