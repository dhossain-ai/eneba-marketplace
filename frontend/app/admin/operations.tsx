"use client";

import { useState } from "react";
import { MediaThumbnail } from "./media-selector";
import { useCart } from "../cart-store";
import { euros } from "../components";
import { EditForm, LoadState, Status, StockStatus, Table, useAdminData, type AdminOffer } from "./shared";

const metrics = [
  ["active_products", "Active products", "products"],
  ["active_sellers", "Active sellers", "sellers"],
  ["paid_orders", "Paid orders", "orders"],
  ["available_keys", "Available keys on active offers", "inventory"],
  ["low_stock_offers", "Low-stock active offers", "inventory"],
  ["out_of_stock_offers", "Out-of-stock active offers", "inventory"],
] as const;

export function Overview() {
  const overview = useAdminData<Record<(typeof metrics)[number][0], number>>("/overview");
  if (!overview.data) return <LoadState error={overview.error} retry={overview.refresh} />;
  const values = overview.data;
  return <div className="admin-metrics">
    {metrics.map(([key, label, href]) => <a className="admin-panel admin-metric" key={key} href={`#${href}`}>
      <span>{label}</span><strong>{values[key].toLocaleString("en-IE")}</strong>
    </a>)}
  </div>;
}

export function Inventory() {
  const { request } = useCart();
  const view = useAdminData<AdminOffer[]>("/offers");
  const [offer, setOffer] = useState<AdminOffer>();
  const [filter, setFilter] = useState("all");
  const [notice, setNotice] = useState("");
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  const rows = view.data.filter(row => filter === "all" ||
    (row.eligible && (filter === "out" ? row.available_quantity === 0 : row.available_quantity > 0 && row.available_quantity < 5)));
  return <>
    <div className="admin-toolbar"><p>Stock is low when an active offer has 1–4 available keys.</p>
      <label className="admin-filter">Stock filter<select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">All offers</option><option value="low">Low stock</option><option value="out">Out of stock</option>
      </select></label>
    </div>
    <p className="admin-notice" role="status">{notice}</p>
    {offer && <EditForm key={offer.id} title={`Import keys · ${offer.product_title}`} action="Import keys" onCancel={() => setOffer(undefined)}
      onSave={async form => {
        const keys = String(form.get("keys")).split(/\r?\n/).map(key => key.trim()).filter(Boolean);
        const result = await request(`/admin/offers/${offer.id}/keys`, "POST", { keys }) as { imported: number };
        setNotice(`${result.imported} demonstration ${result.imported === 1 ? "key" : "keys"} imported.`);
        setOffer(undefined);
        view.refresh();
      }}>
      <p className="admin-wide">Use fictional keys beginning with <code>DEMO-</code>, one per line. You can import up to 200 at a time.</p>
      <label className="admin-wide">Demonstration keys <textarea name="keys" rows={6} maxLength={14000}
        spellCheck={false} autoComplete="off" placeholder="DEMO-EXAMPLE-001" required /></label>
    </EditForm>}
    {rows.length ? <Table label="Digital key inventory" columns={["Product", "Seller", "Available", "Allocated", "Stock", "Actions"]}>
      {rows.map(row => <tr key={row.id}><td><div className="admin-product-art"><MediaThumbnail url={row.product_artwork_url} alt={`${row.product_title} artwork`} small /><strong>{row.product_title}</strong></div></td><td>{row.seller_name}</td>
        <td>{row.available_quantity}</td><td>{row.allocated_quantity}</td><td><StockStatus offer={row} /></td>
        <td><button className="admin-button compact" aria-label={`Import keys for ${row.product_title} from ${row.seller_name}`}
          onClick={() => setOffer(row)}>Import keys</button></td></tr>)}
    </Table> : <p className="admin-panel">No offers match this stock filter.</p>}
  </>;
}

type AdminOrder = {
  id: string; created_at: string; status: string; total_cents: number; currency: "EUR";
  items: { id: string; product_title: string; seller_name: string; quantity: number; unit_price_cents: number; product_artwork_url?: string | null }[];
};

export function Orders() {
  const [ref, setRef] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const view = useAdminData<{ data: AdminOrder[]; meta: { page: number; limit: number; total: number } }>(
    `/orders?${new URLSearchParams({ ref: search, page: String(page) })}`, true,
  );
  return <>
    <form className="admin-toolbar admin-search" onSubmit={event => { event.preventDefault(); setSearch(ref.trim()); setPage(1); }}>
      <label>Order reference<input value={ref} onChange={event => setRef(event.target.value)}
        placeholder="Full reference or prefix" maxLength={36} pattern="[a-fA-F0-9\-]+" /></label>
      <button className="admin-button primary" type="submit">Search</button>
      {search && <button className="admin-button" type="button" onClick={() => { setRef(""); setSearch(""); setPage(1); }}>Clear</button>}
    </form>
    {!view.data ? <LoadState error={view.error} retry={view.refresh} /> : <>
      {view.data.data.length ? <Table label="Orders" columns={["Reference", "Purchased", "Status", "Total", "Items"]}>
        {view.data.data.map(order => <tr key={order.id}>
          <td><span className="admin-reference">{order.id}</span></td>
          <td><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString("en-IE")}</time></td>
          <td><Status active={order.status === "PAID"} live="Paid" inactive={order.status} /></td>
          <td>{euros(order.total_cents)}</td>
          <td><ul className="admin-order-items">{order.items.map(item => <li key={item.id}>
            <div className="admin-product-art"><MediaThumbnail url={item.product_artwork_url} alt={`${item.product_title} current artwork`} small /><div><strong>{item.quantity} × {item.product_title}</strong><small>{item.seller_name} · {euros(item.unit_price_cents)} each</small></div></div>
          </li>)}</ul></td>
        </tr>)}
      </Table> : <p className="admin-panel">No orders match this search.</p>}
      <div className="admin-pagination">
        <button className="admin-button" type="button" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</button>
        <span>Page {page} · {view.data.meta.total} orders</span>
        <button className="admin-button" type="button" disabled={page * view.data.meta.limit >= view.data.meta.total || page === 10000}
          onClick={() => setPage(p => p + 1)}>Next</button>
      </div>
    </>}
  </>;
}
