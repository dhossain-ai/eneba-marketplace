"use client";
import { purchaseAttempt, restoreAttempt, type Attempt } from "../checkout";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  api,
  CartLink,
  supabase,
  useCart,
  type Offer,
  type Item,
} from "../cart-store";
import { subtotal } from "../cart-logic";
import { euros, type Product } from "../components";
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
  const [resolved, setResolved] = useState<GuestLine[]>([]),
    [checking, setChecking] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [quote, setQuote] = useState<Quote | null>(null);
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
      if (active) setResolved(x);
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
  async function signin(mode: "signIn" | "signUp") {
    if (!supabase) {
      setMessage("Sign-in is unavailable.");
      return;
    }
    const result =
      mode === "signIn"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    setMessage(
      result.error?.message ??
        (result.data.session
          ? "Signed in."
          : "Check your email to confirm your account, then return to your cart."),
    );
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
  return (
    <>
      <header className="site-header">
        <div className="header-main shell">
          <Link className="brand" href="/">
            KEY<span>DISTRICT</span>
          </Link>
          <Link href="/products">Browse products</Link>
          <CartLink />
        </div>
      </header>
      <main className="shell detail-page">
        <h1>Your cart</h1>
        {session && (
          <p>
            <Link className="order-link" href="/orders">
              My orders and keys →
            </Link>
          </p>
        )}
        {pending && (
          <section className="purchase-panel">
            <h2>
              {paying
                ? "Processing simulated payment…"
                : "Unconfirmed checkout"}
            </h2>
            <p>
              Demo only. No money changes hands. Retrying can complete the
              original purchase.
            </p>
            <button disabled={paying} onClick={() => void pay()}>
              Retry{" "}
              {pending.body.simulate_failure
                ? "declined simulation"
                : "payment"}{" "}
              ·{" "}
              {euros(
                pending.body.items.reduce(
                  (n, i) => n + i.quantity * i.accepted_unit_price_cents,
                  0,
                ),
              )}
            </button>
          </section>
        )}
        {loading && <p>Loading cart…</p>}
        {error && <p role="alert">{error}</p>}
        {session
          ? lines.map((i) => (
              <div className="offer-row" key={i.offer_id}>
                <div>
                  <strong>{i.title}</strong>
                  <p>
                    {i.seller} · {euros(i.price_cents)} each ·{" "}
                    {i.available_quantity} available
                  </p>
                  {(!i.available || i.available_quantity < i.quantity) && (
                    <p>Requested quantity is unavailable.</p>
                  )}
                </div>
                <label>
                  Quantity{" "}
                  <input
                    type="number"
                    disabled={!!pending || paying}
                    min="1"
                    max="99"
                    value={i.quantity}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isInteger(n) && n >= 1 && n <= 99)
                        void setQuantity(
                          i.offer_id,
                          n,
                          i.last_seen_price_cents,
                        ).catch(() => {});
                    }}
                  />
                </label>
                <button
                  disabled={!!pending || paying}
                  onClick={() =>
                    void setQuantity(i.offer_id, 0, 0).catch(() => {})
                  }
                >
                  Remove
                </button>
              </div>
            ))
          : resolved.map((r) => (
              <div className="offer-row" key={r.item.offerId}>
                <div>
                  <strong>{r.product?.title ?? r.item.slug}</strong>
                  <p>
                    {r.error
                      ? "Unable to check availability"
                      : r.offer
                        ? `${r.offer.seller.name} · ${euros(r.offer.price_cents)} each · ${r.offer.available_quantity} available`
                        : "This offer is unavailable"}
                  </p>
                </div>
                <label>
                  Quantity{" "}
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={r.item.quantity}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isInteger(n) && n >= 1 && n <= 99)
                        void setQuantity(r.item.offerId, n, 0);
                    }}
                  />
                </label>
                <button onClick={() => void setQuantity(r.item.offerId, 0, 0)}>
                  Remove
                </button>
              </div>
            ))}
        {!session && !loading && (
          <p>Available items subtotal: {euros(subtotal(resolved))}</p>
        )}
        {!loading && (session ? lines.length === 0 : guest.length === 0) && (
          <p>
            Your cart is empty. <Link href="/products">Explore products</Link>
          </p>
        )}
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
        {!loading && !session && (
          <section>
            <h2>Sign in to continue to checkout</h2>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button onClick={() => void signin("signIn")}>Sign in</button>{" "}
            <button onClick={() => void signin("signUp")}>Register</button>
          </section>
        )}
        {session && !pending && (
          <>
            <button
              disabled={loading || checking || !lines.length}
              onClick={() => void getQuote()}
            >
              Review checkout
            </button>
            {quote && (
              <section className="purchase-panel">
                <h2>Checkout review</h2>
                {quote.items.map((i) => (
                  <div key={i.offer_id}>
                    <p>
                      {i.title} · {i.seller} · {i.quantity} ×{" "}
                      {euros(i.price_cents)} = {euros(i.line_total_cents)}
                    </p>
                    {i.price_changed && (
                      <p>
                        {i.last_seen_price_cents === 0
                          ? `Confirm current price ${euros(i.price_cents)}.`
                          : `Price changed from ${euros(i.last_seen_price_cents)} to ${euros(i.price_cents)}.`}
                      </p>
                    )}
                    {i.stock_unavailable && (
                      <p>
                        Insufficient stock or offer unavailable. Update your
                        cart.
                      </p>
                    )}
                  </div>
                ))}
                <h3>Subtotal: {euros(quote.subtotal_cents)}</h3>
                {quote.items.some((i) => i.price_changed) && (
                  <button
                    disabled={checking}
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
                      className="pay"
                      disabled={checking || paying}
                      onClick={() => void pay()}
                    >
                      Simulate payment · {euros(quote.subtotal_cents)}
                    </button>{" "}
                    <button
                      disabled={checking || paying}
                      onClick={() => void pay(true)}
                    >
                      Simulate decline
                    </button>
                  </>
                )}
                <p>
                  Prices and stock are checked again before purchase. This
                  review does not reserve stock.
                </p>
              </section>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
        {session && message && !pending && (
          <button onClick={() => window.location.reload()}>Refresh cart</button>
        )}
      </main>
    </>
  );
}
