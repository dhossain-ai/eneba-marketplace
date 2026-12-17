"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CartLink, useCart } from "../cart-store";
import { euros } from "../components";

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
      <code>{value}</code>
      <button aria-live="polite" onClick={copy}>
        {label}
      </button>
    </div>
  );
}

function SummaryRow({ order }: { order: Summary }) {
  return (
    <div>
      <strong>Order {order.order_id}</strong>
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
  useEffect(() => {
    let active = true;
    const path = id
      ? "/orders/" + encodeURIComponent(id)
      : `/orders?page=${page}&limit=12`;
    request(path)
      .then((result) => {
        if (active) setData(result as Summary[] | Detail);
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
  if (!data) return <p>Loading purchase details…</p>;
  if (Array.isArray(data))
    return (
      <>
        <h1>My orders</h1>
        {!data.length && <p>No purchases on this page.</p>}
        {data.map((order) => (
          <Link
            className="offer-row"
            key={order.order_id}
            href={`/orders/${order.order_id}`}
          >
            <SummaryRow order={order} />
            <span className="order-link">View keys →</span>
          </Link>
        ))}
        {page > 1 && <button onClick={() => change(page - 1)}>Previous</button>}
        {data.length === 12 && (
          <button onClick={() => change(page + 1)}>Next</button>
        )}
      </>
    );
  return (
    <>
      <Link href="/orders" className="order-link">
        ← All orders
      </Link>
      <h1>Purchase confirmed</h1>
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
      <header className="site-header">
        <div className="header-main shell">
          <Link className="brand" href="/">
            KEY<span>DISTRICT</span>
          </Link>
          <CartLink />
        </div>
      </header>
      <main className="shell detail-page orders">
        {session ? (
          <Purchases key={session.user.id + ":" + id} id={id} />
        ) : loading ? (
          <p>Checking session…</p>
        ) : (
          <p>
            {error}{" "}
            <Link href="/cart" className="order-link">
              Sign in to view your orders
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
