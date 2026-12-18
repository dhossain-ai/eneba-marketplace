"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthForm } from "../auth-form";
import { safeReturnPath } from "../account-navigation";
import { supabase, useCart } from "../cart-store";
import { euros } from "../components";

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
  return <><h1>My account</h1><nav className="customer-nav" aria-label="Account navigation"><Link aria-current="page" href="/account">Overview</Link><Link href="/orders">Orders &amp; library</Link><Link href="/products">Browse games</Link></nav><section className="purchase-panel"><h2>Account overview</h2><p>Email: {session?.user.email ?? "Not available"}</p><button disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button></section>
    <section className="purchase-panel"><h2>Recent purchases</h2>{error && <p role="alert">{error}</p>}{!orders && !error && <p role="status">Loading purchases…</p>}{orders?.length === 0 && <p>You haven’t made any purchases yet. <Link className="order-link" href="/products">Explore games</Link>.</p>}{orders?.map(order => <Link className="offer-row" key={order.order_id} href={`/orders/${order.order_id}`}><span>Order {order.order_id}<br />{new Date(order.created_at).toLocaleDateString()} · {order.status} · {euros(order.total_cents)}</span><span className="order-link">View keys →</span></Link>)}<p><Link className="order-link" href="/orders">View purchase history →</Link></p></section></>;
}
export default function Account() {
  const { session, loading, error } = useCart();
  const router = useRouter();
  useEffect(() => { if (!session) return; const next = safeReturnPath(new URLSearchParams(window.location.search).get("next")); if (next !== "/account") router.replace(next); }, [session, router]);
  function signedIn() { const next = safeReturnPath(new URLSearchParams(window.location.search).get("next")); if (next !== "/account") router.replace(next); }
  return <><main className="shell detail-page account-page">{session ? <Overview key={session.user.id} /> : loading ? <p role="status">Checking session…</p> : <section className="auth-layout"><div className="auth-brand"><span className="eyebrow">KeyDistrict</span><h1>Your next adventure starts here.</h1><p>Sign in to manage your game library and demo purchases.</p></div><div className="purchase-panel"><h1>Welcome to KeyDistrict</h1>{error && <p role="alert">{error}</p>}<AuthForm returnTo={typeof window === "undefined" ? "/account" : safeReturnPath(new URLSearchParams(window.location.search).get("next"))} onSignedIn={signedIn} /></div></section>}</main></>;
}
