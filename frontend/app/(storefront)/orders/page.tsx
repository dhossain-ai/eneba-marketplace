"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "../../cart-store";
import { euros } from "../../components";
import { hasNextPage } from "../../account-navigation";

type Summary = {
  order_id: string;
  created_at: string;
  status: string;
  total_cents: number;
};
type Item = {
  offer_id: string;
  product_title: string;
  platform_label: string;
  region_label: string;
  seller_name: string;
  unit_price_cents: number;
  quantity: number;
  keys: string[];
};
type Detail = Summary & { items: Item[] };

function CopyKey({ value }: { value: string }) {
  const [label, setLabel] = useState("Copy key");
  const [revealed, setRevealed] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setLabel("Copied");
    } catch {
      setLabel("Select and copy manually");
    }
  }
  return (
    <div className="offer-row">
      <code>{revealed ? value : "•••• •••• ••••"}</code>
      <button aria-pressed={revealed} onClick={() => { setRevealed(!revealed); setLabel("Copy key"); }}>{revealed ? "Hide key" : "Reveal key"}</button>
      <button disabled={!revealed} aria-live="polite" onClick={copy}>
        {label}
      </button>
    </div>
  );
}

function SummaryRow({ order }: { order: Summary }) {
  return (
    <div>
      <strong>Order #{order.order_id.slice(0, 8)}</strong>
      <p>
        {new Date(order.created_at).toLocaleString()} · {order.status}{" "}
        (simulated) · {euros(order.total_cents)}
      </p>
    </div>
  );
}

function Purchases({ id }: { id?: string }) {
  const { request } = useCart();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Summary[] | Detail | null>(null);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);
  useEffect(() => {
    let active = true;
    const path = id
      ? "/orders/" + encodeURIComponent(id)
      : `/orders?page=${page}&limit=12`;
    request(path, "GET", undefined, undefined, true)
      .then((result) => {
        const response = result as { data: Summary[] | Detail; meta?: { total: number } };
        if (active) { setData(response.data); setTotal(response.meta?.total ?? 0); }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, request, page]);
  function change(n: number) {
    setData(null);
    setPage(n);
  }
  if (error)
    return (
      <p role="alert">
        {error} <Link href="/orders">View order history</Link>
      </p>
    );
  if (!data) return <p className="status-box" role="status">Loading purchase details…</p>;
  if (Array.isArray(data))
    return (
      <>
        <Link href="/account" className="order-link">← Account overview</Link>
        <h1>Orders &amp; library</h1><nav className="customer-nav" aria-label="Account navigation"><Link href="/account">Overview</Link><Link href="/orders" aria-current="page">Orders &amp; library</Link></nav>
        {!data.length && <p>No purchases yet. <Link className="order-link" href="/products">Explore games</Link> to get started.</p>}
        {data.map((order) => (
          <Link
            className="offer-row"
            key={order.order_id}
            href={`/orders/${order.order_id}`}
          >
            <SummaryRow order={order} />
            <span className="order-link">View purchase →</span>
          </Link>
        ))}
        {page > 1 && <button onClick={() => change(page - 1)}>Previous</button>}
        {hasNextPage(page, 12, total) && (
          <button onClick={() => change(page + 1)}>Next</button>
        )}
      </>
    );
  return (
    <>
      <Link href="/orders" className="order-link">
        ← All orders
      </Link>
      <h1>Purchase confirmed</h1><p className="customer-success">Payment simulation successful. Your demo keys are ready.</p>
      <SummaryRow order={data} />
      <p>
        These demonstration keys cannot be redeemed. For a real purchase, check
        the region and use the listed platform’s code redemption screen.
      </p>
      {data.items.map((item) => (
        <section className="purchase-panel" key={item.offer_id}>
          <h2>{item.product_title}</h2>
          <p>
            {item.platform_label} · {item.region_label} · Sold by{" "}
            {item.seller_name}
          </p>
          <p>
            {item.quantity} × {euros(item.unit_price_cents)} ={" "}
            {euros(item.quantity * item.unit_price_cents)}
          </p>
          {item.keys.map((value, i) => (
            <CopyKey key={i} value={value} />
          ))}
        </section>
      ))}
    </>
  );
}

export default function Orders() {
  const { session, loading, error } = useCart();
  const { id } = useParams<{ id?: string }>();
  return (
    <>
      <main className="shell detail-page orders">
        {session ? (
          <Purchases key={session.user.id + ":" + id} id={id} />
        ) : loading ? (
          <p>Checking session…</p>
        ) : (
          <p>
            {error}{" "}
            <Link href={`/account?next=${encodeURIComponent(id ? `/orders/${id}` : "/orders")}`} className="order-link">
              Sign in to view your orders
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
