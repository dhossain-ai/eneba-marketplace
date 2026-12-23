"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthForm } from "../../auth-form";
import { safeReturnPath } from "../../account-navigation";
import { supabase, useCart } from "../../cart-store";
import { euros } from "../../components";

type Order = { order_id: string; created_at: string; status: string; total_cents: number };
function Overview() {
  const { session, request } = useCart();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    let active = true;
    request("/orders?page=1&limit=3").then(data => { if (active) setOrders(data as Order[]); }).catch(e => { if (active) setError(e instanceof Error ? e.message : "Purchases are unavailable."); });
    return () => { active = false; };
  }, [request]);
  async function signOut() {
    setSigningOut(true); setError("");
    try { const result = await supabase?.auth.signOut(); if (result?.error) setError(result.error.message); }
    catch { setError("Could not sign out. Please try again."); }
    finally { setSigningOut(false); }
  }
  return <>
    <h1>My account</h1>
    <nav className="customer-nav" aria-label="Account navigation">
      <Link aria-current="page" href="/account">Overview</Link>
      <Link href="/orders">Orders &amp; library</Link>
      <Link href="/products">Browse games</Link>
    </nav>
    <div className="account-grid">
      <section className="purchase-panel account-profile">
        <h2>Account details</h2>
        <p className="customer-muted">Email address</p>
        <strong>{session?.user.email ?? "Not available"}</strong>
        <button className="full-action" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button>
      </section>
      <section className="purchase-panel account-purchases">
        <h2>Recent purchases</h2>
        {error && <p className="status-box" role="alert">{error}</p>}
        {!orders && !error && <p role="status">Loading purchases…</p>}
        {orders?.length === 0 && <div className="account-empty"><h3>Your library is empty</h3><p>Purchase a demo game to find it and its digital keys here.</p><Link className="cta" href="/products">Explore games</Link></div>}
        {orders?.map(order => <Link className="account-order" key={order.order_id} href={`/orders/${order.order_id}`}>
          <div><strong>Order #{order.order_id.slice(0, 8)}</strong><p>{new Date(order.created_at).toLocaleDateString()}</p></div>
          <div><span className="purchase-status">{order.status}</span><strong>{euros(order.total_cents)}</strong></div>
          <span className="order-link">View purchase →</span>
        </Link>)}
        <Link className="order-link" href="/orders">View all orders &amp; library →</Link>
      </section>
    </div>
  </>;
}
export default function Account() {
  const { session, loading, error } = useCart();
  const router = useRouter();
  useEffect(() => { if (!session) return; const next = safeReturnPath(new URLSearchParams(window.location.search).get("next")); if (next !== "/account") router.replace(next); }, [session, router]);
  function signedIn() { const next = safeReturnPath(new URLSearchParams(window.location.search).get("next")); if (next !== "/account") router.replace(next); }
  return <><main className="shell detail-page account-page">{session ? <Overview key={session.user.id} /> : loading ? <p role="status">Checking session…</p> : <section className="auth-layout"><div className="auth-brand"><span className="eyebrow">KeyDistrict</span><h1>Your next adventure starts here.</h1><p>Sign in to manage your game library and demo purchases.</p></div><div className="purchase-panel"><h1>Welcome</h1>{error && <p role="alert">{error}</p>}<AuthForm returnTo={typeof window === "undefined" ? "/account" : safeReturnPath(new URLSearchParams(window.location.search).get("next"))} onSignedIn={signedIn} /></div></section>}</main></>;
}
