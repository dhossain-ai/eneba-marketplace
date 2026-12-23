"use client";
import { purchaseAttempt, restoreAttempt, type Attempt } from "../../checkout";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  api,
  useCart,
  type Offer,
  type Item,
} from "../../cart-store";
import { subtotal, guestResolutionReady } from "../../cart-logic";
import { euros, ProductArtwork, type Product } from "../../components";
type GuestLine = {
  item: Item;
  product: Product | null;
  offer: Offer | null;
  error: boolean;
};
type QuoteItem = {
  offer_id: string;
  title: string;
  seller: string;
  quantity: number;
  price_cents: number;
  last_seen_price_cents: number;
  available_quantity: number;
  price_changed: boolean;
  stock_unavailable: boolean;
  line_total_cents: number;
};
type Quote = { items: QuoteItem[]; subtotal_cents: number; ready: boolean };
export default function Cart() {
  const { session } = useCart();
  return <CartContents key={session?.user.id ?? "guest"} />;
}
function CartContents() {
  const {
    session,
    loading,
    error,
    lines,
    guest,
    unresolved,
    setQuantity,
    removeUnresolved,
    request,
  } = useCart();
  const [resolution, setResolution] = useState<{ items: Item[]; lines: GuestLine[] } | null>(null),
    [checking, setChecking] = useState(false),
    [message, setMessage] = useState(""),
    [quote, setQuote] = useState<Quote | null>(null);
  const guestReady = guestResolutionReady(loading, guest, resolution?.items);
  const resolved = guestReady && resolution?.items === guest ? resolution.lines : [];
  useEffect(() => {
    let active = true;
    if (session) return;
    Promise.all(
      guest.map(async (item) => {
        try {
          const [p, o] = await Promise.all([
            fetch(`${api}/api/v1/products/${encodeURIComponent(item.slug)}`),
            fetch(
              `${api}/api/v1/products/${encodeURIComponent(item.slug)}/offers`,
            ),
          ]);
          if (p.status === 404)
            return { item, product: null, offer: null, error: false };
          if (!p.ok || !o.ok) throw Error();
          return {
            item,
            product: (await p.json()).data as Product,
            offer:
              ((await o.json()).data as Offer[]).find(
                (x) => x.id === item.offerId,
              ) ?? null,
            error: false,
          };
        } catch {
          return { item, product: null, offer: null, error: true };
        }
      }),
    ).then((x) => {
      if (active) setResolution({ items: guest, lines: x });
    });
    return () => {
      active = false;
    };
  }, [guest, session]);
  useEffect(() => {
    setQuote(null);
  }, [lines, session?.user.id]);
  const storageKey = "keydistrict-checkout:" + session?.user.id;
  const [pending, setPending] = useState<Attempt | null>(null);
  const [paying, setPaying] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    if (session) {
      try {
        setPending(restoreAttempt(sessionStorage.getItem(storageKey)));
      } catch {
        setMessage(
          "Unable to restore checkout. Check your orders before paying.",
        );
      }
    }
    return () => {
      mounted.current = false;
    };
  }, [storageKey, session]);

  async function pay(fail = false) {
    if (!session || busy.current || (!pending && !quote?.ready)) return;
    busy.current = true;
    let submitted = false;
    setPaying(true);
    setMessage("");
    try {
      const attempt = pending ?? purchaseAttempt(quote!.items, fail);
      sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      setPending(attempt);
      submitted = true;
      const result = (await request(
        "/checkout",
        "POST",
        attempt.body,
        attempt.key,
      )) as { order_id: string };
      if (!result?.order_id) throw Error();
      sessionStorage.removeItem(storageKey);
      // Reload the provider from the authoritative cart, including edits made after purchase.
      if (mounted.current)
        window.location.replace(
          "/orders/" + encodeURIComponent(result.order_id),
        );
    } catch (e) {
      if (
        e instanceof Error &&
        "status" in e &&
        (e.status === 400 || e.status === 409)
      ) {
        sessionStorage.removeItem(storageKey);
        setPending(null);
        setQuote(null);
        setMessage(e.message);
      } else {
        setMessage(
          submitted || pending
            ? "Payment outcome unknown. Check your orders or retry this same attempt."
            : "Checkout could not start. Enable tab storage to allow safe retries.",
        );
      }
      busy.current = false;
      setPaying(false);
    }
  }
  async function getQuote(accept = false) {
    setChecking(true);
    setMessage("");
    try {
      const accepted =
        accept && quote
          ? quote.items
              .filter((i) => i.price_changed)
              .map((i) => ({
                offer_id: i.offer_id,
                price_cents: i.price_cents,
              }))
          : [];
      setQuote(
        (await request("/checkout/quote", "POST", {
          accepted_prices: accepted,
        })) as Quote,
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Quote unavailable.");
    } finally {
      setChecking(false);
    }
  }
  const [products, setProducts] = useState<Record<string, Product>>({});
  useEffect(() => {
    let active = true;
    if (!session) return;
    Promise.all([...new Set(lines.map(line => line.slug))].map(async slug => {
      try {
        const response = await fetch(`${api}/api/v1/products/${encodeURIComponent(slug)}`);
        return response.ok ? (await response.json()).data as Product : null;
      } catch { return null; }
    })).then(results => {
      if (active) setProducts(Object.fromEntries(results.filter((p): p is Product => !!p).map(p => [p.slug, p])));
    });
    return () => { active = false; };
  }, [session, lines]);
  const ready = !loading && (session || guestReady) && (!error || (!session && error.includes("session has expired"))) && !resolved.some(r => r.error);
  const total = session ? lines.reduce((sum, i) => sum + (i.available && i.quantity <= i.available_quantity ? i.price_cents * i.quantity : 0), 0) : subtotal(resolved);
  const count = session ? lines.length : guest.length;
  const cartRows = session ? lines.map(i => ({
    id: i.offer_id, slug: i.slug, title: i.title, seller: i.seller,
    product: products[i.slug], quantity: i.quantity, price: i.price_cents,
    stock: i.available ? i.available_quantity : 0, seen: i.last_seen_price_cents
  })) : resolved.map(r => ({
    id: r.item.offerId, slug: r.item.slug, title: r.product?.title ?? r.item.slug,
    seller: r.offer?.seller.name ?? "Unavailable", product: r.product,
    quantity: r.item.quantity, price: r.offer?.price_cents ?? null,
    stock: r.offer?.available_quantity ?? 0, seen: 0
  }));
  const [editing, setEditing] = useState(false);
  async function update(id: string, quantity: number, seen: number) {
    setEditing(true);
    setQuote(null);
    try { await setQuantity(id, quantity, seen); }
    catch { /* Provider reports the error. */ }
    finally { setEditing(false); }
  }
  return (
      <main className="shell detail-page customer-cart">
        <Link className="order-link" href="/products">← Continue shopping</Link>
        <h1>Your cart</h1>
        <div className="customer-grid">
          <div className="cart-items">
            {(loading || (!session && !guestReady)) && <p className="status-box" role="status">Loading cart…</p>}
            {error && <p className="status-box" role="alert">{error}</p>}
            {cartRows.map(row => <article className="cart-line" key={row.id}>
              <Link className="cart-art" href={`/products/${row.slug}`}><ProductArtwork url={row.product?.artwork_url ?? null}/></Link>
              <div className="cart-info">
                <Link href={`/products/${row.slug}`}><strong>{row.title}</strong></Link>
                <p>{row.seller}</p>
                {row.product && <div className="labels"><span>{row.product.platform}</span><span>{row.product.region}</span></div>}
                <p>{row.price !== null ? euros(row.price) + " each" : "Price unavailable"}</p>
                {row.stock < row.quantity && <p className="customer-warning">Requested quantity unavailable</p>}
              </div>
              <div className="cart-quantity">
                <span>Quantity</span>
                <div className="quantity-stepper">
                  <button aria-label={`Decrease quantity of ${row.title}`} disabled={editing || checking || !!pending || paying || row.quantity <= 1} onClick={() => void update(row.id, row.quantity - 1, row.seen)}>−</button>
                  <output aria-label={`Quantity of ${row.title}`}>{row.quantity}</output>
                  <button aria-label={`Increase quantity of ${row.title}`} disabled={editing || checking || !!pending || paying || row.quantity >= Math.min(99, row.stock)} onClick={() => void update(row.id, row.quantity + 1, row.seen)}>+</button>
                </div>
              </div>
              <div className="cart-line-total">
                <strong>{row.price !== null && row.stock >= row.quantity ? euros(row.price * row.quantity) : "Unavailable"}</strong>
                <button className="subtle-action" disabled={editing || checking || !!pending || paying} onClick={() => void update(row.id, 0, 0)}>Remove</button>
              </div>
            </article>)}
            {ready && !count && <section className="purchase-panel"><h2>Your cart is empty</h2><p>Find your next game in the marketplace.</p><Link className="cta" href="/products">Explore products</Link></section>}
            {!session && guestReady && resolved.some(r => r.error) && <p className="status-box" role="alert">Subtotal unavailable. Refresh to check current prices and stock.</p>}
        {unresolved.length > 0 && (
          <section>
            <h2>Items not merged</h2>
            <p>
              These items exceeded stock or are unavailable. Remove them when
              reviewed.
            </p>
            {unresolved.map((i) => (
              <p key={i.offerId}>
                {i.slug} · {i.quantity}{" "}
                <button onClick={() => removeUnresolved(i.offerId)}>
                  Remove
                </button>
              </p>
            ))}
          </section>
        )}
          </div>
          <aside className="purchase-panel cart-summary">
            <h2>Order summary</h2>
            <div className="summary-total"><span>Available items subtotal</span><strong>{ready ? euros(total) : "—"}</strong></div>
            {!quote && <p className="customer-muted">Simulated purchases only. No real money is charged.</p>}
            {message && <p className="status-box" role="status">{message}</p>}
            {!session && !loading && (count > 0 || error) && <Link className="cta full-action" href="/account?next=%2Fcart">Sign in to checkout →</Link>}
            {session && !pending && !quote && <button className="primary-action full-action" disabled={!ready || checking || editing || !lines.length} onClick={() => void getQuote()}>{checking ? "Checking prices and stock…" : "Review checkout"}</button>}
            {pending && <><h3>Unconfirmed checkout</h3><p>Retry the original payment attempt to recover its outcome.</p><p><strong>{euros(pending.body.items.reduce((sum, item) => sum + item.quantity * item.accepted_unit_price_cents, 0))}</strong> · <Link className="order-link" href="/orders">Check your orders</Link></p><button className="primary-action full-action" disabled={paying} onClick={() => void pay()}>{paying ? "Processing simulated payment…" : "Retry payment"}</button></>}
            {quote && !pending && (
              <section className="checkout-review" aria-busy={paying || checking}>
                <h2>Checkout review</h2>
                {quote.items.map((i) => (
                  <div className="quote-line" key={i.offer_id}>
                    <p>
                      <strong>{i.title}</strong><br />{i.seller} · {i.quantity} × {euros(i.price_cents)}
                    </p>
                    <strong className="quote-price">{euros(i.line_total_cents)}</strong>
                    {i.price_changed && (
                      <p>
                        {i.last_seen_price_cents === 0
                          ? `Confirm current price ${euros(i.price_cents)}.`
                          : `Price changed from ${euros(i.last_seen_price_cents)} to ${euros(i.price_cents)}.`}
                      </p>
                    )}
                    {i.stock_unavailable && (
                      <p className="customer-warning">
                        Insufficient stock or offer unavailable. Update your
                        cart.
                      </p>
                    )}
                  </div>
                ))}
                <div className="summary-total"><span>Purchase total</span><strong>{euros(quote.subtotal_cents)}</strong></div>
                {quote.items.some(i => i.stock_unavailable) && <button className="full-action" disabled={checking || editing} onClick={() => void getQuote()}>Recheck availability</button>}
                {quote.items.some((i) => i.price_changed) && (
                  <button
                    className="primary-action full-action"
                    disabled={checking || editing}
                    onClick={() => void getQuote(true)}
                  >
                    Confirm changed prices
                  </button>
                )}
                {quote.ready && (
                  <>
                    <p>
                      Simulated payment · Demo keys only. No real money will be
                      charged.
                    </p>
                    <button
                      className="pay full-action"
                      disabled={editing || checking || paying}
                      onClick={() => void pay()}
                    >
                      {paying ? "Processing simulated payment…" : `Simulate payment · ${euros(quote.subtotal_cents)}`}
                    </button>{" "}
                    <button
                      className="subtle-action full-action"
                      disabled={editing || checking || paying}
                      onClick={() => void pay(true)}
                    >
                      Simulate decline (test)
                    </button>
                  </>
                )}
                <p>
                  Prices and stock are checked again before purchase. This
                  review does not reserve stock.
                </p>
              </section>
            )}
          </aside>
        </div>
        {session && message && !pending && (
          <button onClick={() => window.location.reload()}>Refresh cart</button>
        )}
      </main>
  );
}
