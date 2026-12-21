"use client";

import { euros } from "../components";
import { ImageUpload } from "./image-upload";
import { MediaThumbnail } from "./media-selector";
import { ActiveField, EditForm, LoadState, SelectField, Status, Table, useAdminData, useAdminEditor, type AdminOffer, type Choice } from "./shared";

export type AdminProduct = {
  id: string; slug: string; title: string; description: string; kind: string; platform_id: string;
  region_id: string; platform: string; region: string; artwork_url: string | null;
  reference_price_cents: number | null; active: boolean;
};

type AdminSeller = { id: string; display_name: string; rating_demo: number | null; active: boolean };

export function Products() {
  const view = useAdminEditor<AdminProduct>("/products");
  const classifications = useAdminData<{ platforms: Choice[]; regions: Choice[] }>("/classifications");
  const product = view.current;
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  return <>
    <div className="admin-toolbar"><p>Manage catalog listings and their storefront visibility.</p>
      <button className="admin-button primary" type="button" onClick={() => view.setEditor("new")}>Add product</button>
    </div>
    <p className="admin-notice" role="status">{view.notice}</p>
    {view.editor && (!classifications.data ? <LoadState error={classifications.error} retry={classifications.refresh} /> :
      <EditForm key={product?.id ?? "new"} title={product ? "Edit product" : "Add product"} action={product ? undefined : "Create product"}
        onCancel={() => view.setEditor(null)} onSave={form => view.save({
          title: form.get("title"), slug: form.get("slug"), description: form.get("description"),
          kind: form.get("kind"), platform_id: form.get("platform_id"), region_id: form.get("region_id"),
          artwork_url: String(form.get("artwork_url")).trim() || null,
          reference_price_cents: form.get("reference_price_cents") === "" ? null : Number(form.get("reference_price_cents")),
          active: form.has("active"),
        })}>
        <label>Product title<input name="title" defaultValue={product?.title} maxLength={150} required /></label>
        <label>Storefront slug<input name="slug" defaultValue={product?.slug} readOnly={!!product} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
        <label className="admin-wide">Description<textarea name="description" rows={4} maxLength={4000} defaultValue={product?.description} /></label>
        <SelectField name="kind" label="Kind" value={product?.kind ?? "game_key"}
          options={[{ id: "game_key", label: "Game key" }, { id: "gift_card", label: "Gift card" }]} />
        <SelectField name="platform_id" label="Platform" value={product?.platform_id} options={classifications.data.platforms} />
        <SelectField name="region_id" label="Region" value={product?.region_id} options={classifications.data.regions} />
        <label>Reference price (EUR cents)<input name="reference_price_cents" type="number" step={1} min={0} max={2147483647}
          defaultValue={product?.reference_price_cents ?? ""} /></label>
        <ImageUpload name="artwork_url" initial={product?.artwork_url ?? ""} kind="covers" />
        <ActiveField active={product?.active} />
      </EditForm>)}
    {view.data.length ? <Table label="Products" columns={["Product", "Platform", "Region", "Visibility", "Actions"]}>
      {view.data.map(row => <tr key={row.id}><td><strong>{row.title}</strong><small>{row.slug}</small></td>
        <td>{row.platform}</td><td>{row.region}</td><td><Status active={row.active} /></td>
        <td><button className="admin-button compact" aria-label={`Edit ${row.title}`} onClick={() => view.setEditor(row)}>Edit</button></td></tr>)}
    </Table> : <p className="admin-panel">No products yet.</p>}
  </>;
}

export function Sellers() {
  const view = useAdminEditor<AdminSeller>("/sellers");
  const seller = view.current;
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  return <>
    <div className="admin-toolbar"><p>Manage seller names and whether their offers can be purchased.</p>
      <button className="admin-button primary" type="button" onClick={() => view.setEditor("new")}>Add seller</button>
    </div>
    <p className="admin-notice" role="status">{view.notice}</p>
    {view.editor && <EditForm key={seller?.id ?? "new"} title={seller ? "Edit seller" : "Add seller"} action={seller ? undefined : "Create seller"}
      onCancel={() => view.setEditor(null)} onSave={form => view.save({ display_name: form.get("display_name"), active: form.has("active") })}>
      <label>Seller name<input name="display_name" maxLength={100} defaultValue={seller?.display_name} required /></label>
      <ActiveField active={seller?.active} />
    </EditForm>}
    {view.data.length ? <Table label="Sellers" columns={["Seller", "Demo rating", "Visibility", "Actions"]}>
      {view.data.map(row => <tr key={row.id}><td><strong>{row.display_name}</strong></td>
        <td>{row.rating_demo === null ? "—" : `${row.rating_demo.toFixed(2)} / 5`}</td><td><Status active={row.active} /></td>
        <td><button className="admin-button compact" aria-label={`Edit ${row.display_name}`} onClick={() => view.setEditor(row)}>Edit</button></td></tr>)}
    </Table> : <p className="admin-panel">No sellers yet.</p>}
  </>;
}

export function Offers() {
  const view = useAdminEditor<AdminOffer>("/offers");
  const products = useAdminData<AdminProduct[]>("/products");
  const sellers = useAdminData<AdminSeller[]>("/sellers");
  const offer = view.current;
  if (!view.data) return <LoadState error={view.error} retry={view.refresh} />;
  const choicesReady = products.data && sellers.data;
  return <>
    <div className="admin-toolbar"><p>Set offer prices in EUR and control seller offer visibility.</p>
      <button className="admin-button primary" type="button" onClick={() => view.setEditor("new")}>Add offer</button>
    </div>
    <p className="admin-notice" role="status">{view.notice}</p>
    {view.editor === "new" && !choicesReady && <LoadState error={products.error ?? sellers.error}
      retry={() => { products.refresh(); sellers.refresh(); }} />}
    {view.editor === "new" && choicesReady && (!products.data?.length || !sellers.data?.length) &&
      <p className="admin-panel">Create a product and a seller before adding an offer.</p>}
    {view.editor && (offer || (products.data?.length && sellers.data?.length)) ? <EditForm key={offer?.id ?? "new"}
      title={offer ? `Edit offer · ${offer.product_title}` : "Add offer"} action={offer ? undefined : "Create offer"}
      onCancel={() => view.setEditor(null)} onSave={form => view.save({
        ...(!offer && { product_id: form.get("product_id"), seller_id: form.get("seller_id") }),
        price_cents: Number(form.get("price_cents")), active: form.has("active"),
      })}>
      {!offer && <>
        <SelectField name="product_id" label="Product" options={(products.data ?? []).map(row => ({ id: row.id, label: `${row.title} · ${row.slug}` }))} />
        <SelectField name="seller_id" label="Seller" options={(sellers.data ?? []).map(row => ({ id: row.id, label: row.display_name }))} />
      </>}
      <label>Price (EUR cents)<input name="price_cents" type="number" step={1} min={1} max={2147483647} defaultValue={offer?.price_cents} required /></label>
      <ActiveField active={offer?.active} />
    </EditForm> : null}
    {view.data.length ? <Table label="Offers" columns={["Product", "Seller", "Price", "Visibility", "Actions"]}>
      {view.data.map(row => <tr key={row.id}><td><div className="admin-product-art"><MediaThumbnail url={row.product_artwork_url} alt={`${row.product_title} artwork`} small /><strong>{row.product_title}</strong></div></td><td>{row.seller_name}</td>
        <td>{euros(row.price_cents)}</td><td><Status active={row.eligible} inactive={row.active ? "Product or seller inactive" : "Inactive"} /></td>
        <td><button className="admin-button compact" aria-label={`Edit ${row.product_title} offer from ${row.seller_name}`}
          onClick={() => view.setEditor(row)}>Edit</button></td></tr>)}
    </Table> : <p className="admin-panel">No offers yet.</p>}
  </>;
}
