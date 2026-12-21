"use client";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useContext, useEffect, useRef, useState } from "react";
import { api, supabase, useCart } from "../cart-store";
import { UploadBusyContext } from "./shared";

type Asset = { url: string; public_id: string; width: number; height: number };
export function MediaThumbnail({ url, alt, small = false }: { url?: string | null; alt: string; small?: boolean }) {
  const [failedURL, setFailedURL] = useState("");
  const valid = !!url && (url.startsWith("/") && !url.startsWith("//") || /^https:\/\//.test(url));
  return <Image className={small ? "admin-inherited-art" : "admin-image-preview"} src={valid && failedURL !== url ? url : "/covers/catalog-demo.svg"}
    alt={alt} width={small ? 48 : 640} height={small ? 64 : 280} unoptimized onError={() => setFailedURL(url ?? "")} />;
}
export function MediaSelector({ kind, initial, onSelect, onClose }: { kind: "covers" | "banners"; initial: string; onSelect: (url: string) => void; onClose: () => void }) {
  const { session } = useCart(); const setFormBusy = useContext(UploadBusyContext);
  const dialog = useRef<HTMLDialogElement>(null), active = useRef<XMLHttpRequest | null>(null), libraryRequest = useRef<AbortController | null>(null);
  const [source, setSource] = useState("upload"), [selected, setSelected] = useState(initial), [external, setExternal] = useState("");
  const [progress, setProgress] = useState<number | null>(null), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [assets, setAssets] = useState<Asset[]>([]), [cursor, setCursor] = useState(""), [loading, setLoading] = useState(false), [dragging, setDragging] = useState(false);
  const busy = progress !== null;
  useEffect(() => {
    const element = dialog.current; element?.showModal(); const overflow = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { active.current?.abort(); libraryRequest.current?.abort(); setFormBusy(false); document.body.style.overflow = overflow; };
  }, [setFormBusy]);
  const unauthorized = () => { void supabase?.auth.signOut({ scope: "local" }); };
  function transfer(path: string, body: FormData | string) {
    if (!session) { setError("Please sign in again."); return; }
    setError(""); setNotice(""); setProgress(0); setFormBusy(true);
    const xhr = new XMLHttpRequest(); active.current = xhr;
    const finish = () => { if (active.current === xhr) { active.current = null; setProgress(null); setFormBusy(false); } };
    xhr.open("POST", `${api}/api/v1/admin/media/${path}`); xhr.timeout = 90000; xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    if (typeof body === "string") xhr.setRequestHeader("Content-Type", "application/json");
    xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      let result; try { result = JSON.parse(xhr.responseText); } catch { /* Safe fallback below. */ }
      if (xhr.status === 201 && typeof result?.data?.url === "string") { setSelected(result.data.url); setNotice("Image stored in Cloudinary. Choose Use image, then save your changes."); }
      else { setError(result?.error?.message ?? "Unable to store this image. Please try again."); if (xhr.status === 401) unauthorized(); } finish();
    };
    xhr.onerror = () => { setError("Connection failed. Check your connection and try again."); finish(); };
    xhr.ontimeout = () => { setError("The image operation timed out. Please try again."); finish(); }; xhr.onabort = finish; xhr.send(body);
  }
  function upload(files: FileList | File[]) {
    if (busy) return; setError(""); if (files.length !== 1) { setError("Choose exactly one image."); return; } const file = files[0];
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    if (!file.size || file.size > 10 * 1024 * 1024) { setError("Choose an image no larger than 10 MiB."); return; }
    const body = new FormData(); body.append("file", file); body.append("kind", kind); transfer("images", body);
  }
  async function library(next = "") {
    if (!session) return; libraryRequest.current?.abort(); const controller = new AbortController(); libraryRequest.current = controller; setLoading(true); setError("");
    try {
      const response = await fetch(`${api}/api/v1/admin/media/images${next ? `?cursor=${encodeURIComponent(next)}` : ""}`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]) });
      const result = await response.json(); if (!response.ok) { if (response.status === 401) unauthorized(); throw Error(result?.error?.message ?? "Unable to load the media library."); }
      if (!controller.signal.aborted) { setAssets(old => next ? [...old, ...result.data.assets.filter((asset: Asset) => !old.some(item => item.public_id === asset.public_id))] : result.data.assets); setCursor(result.data.next_cursor ?? ""); }
    } catch (error) { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Unable to load the media library. Please retry."); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }
  return createPortal(<dialog ref={dialog} className="kd-media-dialog" aria-labelledby="media-selector-title" onCancel={onClose} onClose={onClose}>
    <div className="media-dialog-header"><h2 id="media-selector-title">Choose {kind === "covers" ? "product cover" : "banner image"}</h2><button className="admin-button" type="button" onClick={onClose} aria-label="Close media selector">Close</button></div>
    <div className="media-sources" role="group" aria-label="Image sources">{[["upload", "Upload from device"], ["url", "Import from URL"], ["library", "Media library"]].map(([value, label]) => <button key={value} type="button" className="admin-button" aria-pressed={source === value} disabled={busy}
      onClick={() => { setSource(value); setError(""); if (value === "library") void library(); }}>{label}</button>)}</div>
    <div className="media-dialog-body">
      {source === "upload" && <div className={`media-dropzone${dragging ? " dragging" : ""}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files); }}>
        <p>Drop one image here or choose a file</p><label>Image file<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { if (event.target.files?.length) upload(event.target.files); event.target.value = ""; }} /></label><p>JPEG, PNG or WebP · up to 10 MiB</p></div>}
      {source === "url" && <div className="media-import"><label>External HTTPS image URL<input type="url" value={external} disabled={busy} placeholder="https://example.com/image.webp" onChange={event => setExternal(event.target.value)} /></label>
        <button className="admin-button" type="button" disabled={busy || !external.trim()} onClick={() => transfer("import", JSON.stringify({ url: external.trim(), kind }))}>Import image</button><p>The server checks and stores the image in Cloudinary. Redirects and private network URLs are blocked.</p></div>}
      {source === "library" && <div><div className="media-library-grid">{assets.map(asset => <button key={asset.public_id} type="button" className="media-library-item" aria-pressed={selected === asset.url} onClick={() => setSelected(asset.url)}>
        <MediaThumbnail url={asset.url} alt={asset.public_id} /><span>{asset.public_id.split("/").at(-1)}</span><small>{asset.width} × {asset.height}</small></button>)}</div>
        {loading && <p role="status">Loading media library…</p>}{!loading && !assets.length && !error && <p>No KeyDistrict images yet. Upload or import an image first.</p>}
        <button type="button" className="admin-button" disabled={loading} onClick={() => void library(cursor)}>{cursor ? "Load more images" : "Refresh library"}</button></div>}
      {busy && <div role="status"><progress aria-label="Image upload progress" max={100} value={progress} /><span>{progress < 100 ? ` Uploading ${progress}%` : source === "url" ? " Downloading and storing image…" : " Storing image in Cloudinary…"}</span></div>}
      {error && <p className="admin-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      {selected && <div className="media-selection"><p>Selected image</p><MediaThumbnail url={selected} alt="Selected image preview" /></div>}
    </div>
    <div className="media-dialog-footer"><button className="admin-button" type="button" onClick={onClose}>Cancel</button>{selected && <button className="admin-button" type="button" disabled={busy} onClick={() => onSelect("")}>Remove image</button>}<button className="admin-button primary" type="button" disabled={busy || !selected} onClick={() => onSelect(selected)}>Use image</button></div>
  </dialog>, document.body);
}
