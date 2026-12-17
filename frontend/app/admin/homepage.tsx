"use client";

import { useState } from "react";
import { useCart } from "../cart-store";
import type { AdminProduct } from "./catalog";
import { ActiveField, EditForm, LoadState, SelectField, Status, Table, editorBody, useAdminData, useAdminEditor } from "./shared";

type Placement = { active: boolean; sort_order: number };
type Banner = Placement & { id: string; title: string; image_url: string | null; target_path: string };
type PromotedProduct = Placement & { product_id: string; title: string; product_active: boolean };

function PlacementFields({ row }: { row?: Placement }) {
  return <>
    <label>Display order<input name="sort_order" type="number" step={1} min={0} max={2147483647}
      defaultValue={row?.sort_order ?? 0} required /></label>
    <ActiveField active={row?.active} label="Visible on homepage" />
  </>;
}

function Banners() {
  const view = useAdminEditor<Banner>("/home/banners");
  const banner = view.current;
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  return <>
    <div className="admin-toolbar"><p>Promote storefront pages with a linked banner.</p>
      <button type="button" className="admin-button primary" onClick={() => view.setEditor("new")}>Add banner</button>
    </div>
    <p className="admin-notice" role="status">{view.notice}</p>
    {view.editor && <EditForm key={banner?.id ?? "new"} title={banner ? "Edit banner" : "Add banner"} action={banner ? undefined : "Create banner"}
      onCancel={() => view.setEditor(null)} onSave={form => view.save({
        ...editorBody(form), title: form.get("title"), target_path: String(form.get("target_path")).trim(),
        image_url: String(form.get("image_url")).trim() || null,
      })}>
      <label>Title<input name="title" defaultValue={banner?.title} maxLength={150} required /></label>
      <label>Storefront link<input name="target_path" defaultValue={banner?.target_path} maxLength={110} placeholder="/products/example" required /></label>
      <label className="admin-wide">Image reference<input name="image_url" defaultValue={banner?.image_url ?? ""}
        maxLength={500} placeholder="/banners/example.svg or https://…" /></label>
      <PlacementFields row={banner} />
    </EditForm>}
    {view.data.length ? <Table label="Promotional banners" columns={["Title", "Target", "Order", "Visibility", "Actions"]}>
      {view.data.map(row => <tr key={row.id}><td><strong>{row.title}</strong></td><td>{row.target_path}</td><td>{row.sort_order}</td>
        <td><Status active={row.active} live="Visible" inactive="Hidden" /></td>
        <td><button className="admin-button compact" aria-label={`Edit banner ${row.title}`} onClick={() => view.setEditor(row)}>Edit</button></td></tr>)}
    </Table> : <p className="admin-panel">No banners yet.</p>}
  </>;
}

function PromotedProducts({ section, label }: { section: string; label: string }) {
  const { request } = useCart();
  const path = `/home/${section}`;
  const view = useAdminData<PromotedProduct[]>(path);
  const products = useAdminData<AdminProduct[]>("/products");
  const [editor, setEditor] = useState<PromotedProduct | "new" | null>(null);
  const [notice, setNotice] = useState("");
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  const row = editor === "new" ? undefined : editor ?? undefined;
  const listed = new Set(view.data.map(product => product.product_id));
  const options = products.data?.filter(product => !listed.has(product.id))
    .map(product => ({ id: product.id, label: `${product.title} · ${product.slug}` }));
  return <>
    <div className="admin-toolbar"><p>Visible products are shown in ascending display order.</p>
      <button type="button" className="admin-button primary" onClick={() => setEditor("new")}>Add product</button>
    </div>
    <p className="admin-notice" role="status">{notice}</p>
    {editor === "new" && !options && <LoadState error={products.error} retry={products.refresh} />}
    {editor === "new" && options?.length === 0 && <p className="admin-panel">All catalog products are already in this section.</p>}
    {editor && (row || !!options?.length) && <EditForm key={row?.product_id ?? "new"}
      title={row ? `Edit placement · ${row.title}` : `Add product to ${label.toLowerCase()}`}
      action={row ? undefined : "Add product"} onCancel={() => setEditor(null)} onSave={async form => {
        await request(`/admin${path}/${row?.product_id ?? form.get("product_id")}`, "PUT", editorBody(form));
        setEditor(null);
        setNotice(row ? "Placement saved." : "Product added to section.");
        view.refresh();
      }}>
      {!row && <SelectField name="product_id" label="Product" options={options ?? []} />}
      <PlacementFields row={row} />
    </EditForm>}
    {view.data.length ? <Table label={label} columns={["Product", "Order", "Visibility", "Actions"]}>
      {view.data.map(item => <tr key={item.product_id}><td><strong>{item.title}</strong></td><td>{item.sort_order}</td>
        <td><Status active={item.active && item.product_active} live="Visible" inactive={item.active ? "Product inactive" : "Hidden"} /></td>
        <td><button className="admin-button compact" aria-label={`Edit placement for ${item.title}`} onClick={() => setEditor(item)}>Edit</button></td></tr>)}
    </Table> : <p className="admin-panel">No products in this section yet.</p>}
  </>;
}

const sections = [["banners", "Promotional banners"], ["best-sellers", "Best sellers"], ["deals", "Deals"]] as const;

export function Homepage() {
  const [section, setSection] = useState<(typeof sections)[number]>(sections[0]);
  return <>
    <div className="admin-subnav" role="group" aria-label="Homepage sections">
      {sections.map(item => <button key={item[0]} type="button" className="admin-button" aria-pressed={section === item}
        onClick={() => setSection(item)}>{item[1]}</button>)}
    </div>
    {section[0] === "banners" ? <Banners /> : <PromotedProducts key={section[0]} section={section[0]} label={section[1]} />}
  </>;
}
