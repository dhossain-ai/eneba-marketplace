"use client";

import { createContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useCart } from "../cart-store";

export type Choice = { id: string; label: string };
export type AdminOffer = {
	product_artwork_url?: string | null;
  id: string; product_id: string; seller_id: string; product_title: string; seller_name: string;
  price_cents: number; active: boolean; eligible: boolean; available_quantity: number; allocated_quantity: number;
};

export function useAdminData<T>(path: string, withMeta = false) {
  const { request } = useCart();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ path: string; version: number; request: typeof request; data?: T; error?: string }>();
  useEffect(() => {
    let alive = true;
    void request(`/admin${path}`, "GET", undefined, undefined, withMeta).then(
      data => { if (alive) setResult({ path, version, request, data: data as T }); },
      (error: Error) => { if (alive) setResult({ path, version, request, error: error.message }); },
    );
    return () => { alive = false; };
  }, [path, request, version, withMeta]);
  const current = result?.path === path && result.version === version && result.request === request ? result : undefined;
  return { data: current?.data, error: current?.error, refresh: () => setVersion(v => v + 1) };
}

export function LoadState({ error, retry }: { error?: string; retry: () => void }) {
  return error ? <div className="admin-panel">
    <p role="alert">{error}</p><button className="admin-button" type="button" onClick={retry}>Retry</button>
  </div> : <p className="admin-panel" role="status">Loading…</p>;
}

export function Table({ columns, children, label }: { columns: string[]; children: ReactNode; label: string }) {
  return <div className="admin-table-wrap" role="region" aria-label={label} tabIndex={0}>
    <table className="admin-table">
      <caption className="sr-only">{label}</caption>
      <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>;
}

export function Status({ active, live = "Active", inactive = "Inactive" }: { active: boolean; live?: string; inactive?: string }) {
  return <span className={`admin-status${active ? " good" : ""}`}>{active ? live : inactive}</span>;
}

export function StockStatus({ offer }: { offer: AdminOffer }) {
  if (!offer.eligible) return <span className="admin-status">Inactive offer</span>;
  if (offer.available_quantity === 0) return <span className="admin-status critical">Out of stock</span>;
  if (offer.available_quantity < 5) return <span className="admin-status warning">Low stock</span>;
  return <span className="admin-status good">In stock</span>;
}

export function SelectField({ name, label, options, value }: { name: string; label: string; options: Choice[]; value?: string }) {
  return <label>{label}<select name={name} defaultValue={value ?? ""} required>
    <option value="" disabled>Select {label.toLowerCase()}</option>
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select></label>;
}

export function ActiveField({ active, label = "Active" }: { active?: boolean; label?: string }) {
  return <label className="admin-checkbox"><input type="checkbox" name="active" defaultChecked={active ?? true} />{label}</label>;
}

export function editorBody(form: FormData) {
  return { active: form.has("active"), sort_order: Number(form.get("sort_order")) };
}

export const UploadBusyContext = createContext<(busy: boolean) => void>(() => {});

export function EditForm({ title, children, onSave, onCancel, action = "Save changes" }: {
  title: string; children: ReactNode; onSave: (form: FormData) => Promise<void>; onCancel: () => void; action?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try { await onSave(form); }
    catch (error) { setError(error instanceof Error ? error.message : "The request failed."); }
    finally { setBusy(false); }
  }
  return <form ref={formRef} className="admin-panel admin-editor" onSubmit={submit}>
    <h2>{title}</h2>
    <fieldset disabled={busy}>
      <UploadBusyContext.Provider value={setUploading}><div className="admin-fields">{children}</div></UploadBusyContext.Provider>
      {error && <p role="alert" className="admin-error">{error}</p>}
      <div className="admin-actions">
        <button className="admin-button primary" type="submit" disabled={uploading}>{busy ? "Working…" : action}</button>
        <button className="admin-button" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </fieldset>
  </form>;
}

export function useAdminEditor<T extends { id: string }>(path: string) {
  const { request } = useCart();
  const resource = useAdminData<T[]>(path);
  const [editor, setEditor] = useState<T | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const current = editor === "new" ? undefined : editor ?? undefined;
  async function save(body: unknown) {
    await request(`/admin${path}${current ? `/${current.id}` : ""}`, current ? "PUT" : "POST", body);
    setEditor(null);
    setNotice(current ? "Changes saved." : "Record added.");
    resource.refresh();
  }
  return { ...resource, editor, setEditor, current, notice, save };
}
