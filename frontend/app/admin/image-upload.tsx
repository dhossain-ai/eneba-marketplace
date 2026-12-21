"use client";

import Image from "next/image";
import { useContext, useEffect, useRef, useState } from "react";
import { api, supabase, useCart } from "../cart-store";
import { UploadBusyContext } from "./shared";

export function ImageUpload({ name, initial = "", kind }: { name: string; initial?: string; kind: "covers" | "banners" }) {
  const { session } = useCart();
  const setFormBusy = useContext(UploadBusyContext);
  const [url, setUrl] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [broken, setBroken] = useState(false);
  const previewURL = url.startsWith("/") && !url.startsWith("//") ? url : (() => {
    try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? url : ""; } catch { return ""; }
  })();
  const active = useRef<XMLHttpRequest | null>(null);
  useEffect(() => () => { active.current?.abort(); setFormBusy(false); }, [session?.user.id, setFormBusy]);
  async function upload(file?: File) {
    setError(""); setNotice("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Choose a JPEG, PNG or WebP image."); return; }
    if (!file.size || file.size > 10 * 1024 * 1024) { setError("Choose an image no larger than 10 MiB."); return; }
    if (!session) { setError("Please sign in again."); return; }
    const xhr = new XMLHttpRequest(); active.current = xhr;
    setProgress(0); setFormBusy(true);
    const finish = () => { if (active.current === xhr) { active.current = null; setProgress(null); setFormBusy(false); } };
    xhr.open("POST", `${api}/api/v1/admin/media/images`);
    xhr.timeout = 90000;
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onload = () => {
      let result;
      try { result = JSON.parse(xhr.responseText); } catch { /* Safe generic error below. */ }
      if (xhr.status === 201 && typeof result?.data?.url === "string") {
        setUrl(result.data.url); setBroken(false); setNotice("Image uploaded. Save changes to publish it.");
      } else {
        setError(result?.error?.message ?? "Upload failed. Please try again.");
        if (xhr.status === 401) void supabase?.auth.signOut({ scope: "local" });
      }
      finish();
    };
    xhr.onerror = () => { setError("Unable to reach the upload service. Check your connection and try again."); finish(); };
    xhr.ontimeout = () => { setError("The upload timed out. Please try again."); finish(); };
    xhr.onabort = finish;
    const body = new FormData(); body.append("file", file); body.append("kind", kind); xhr.send(body);
  }
  return <div className={`admin-wide admin-image-upload ${kind}`}>
    <label>{kind === "covers" ? "Product cover" : "Banner image"}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={progress !== null}
        onChange={event => { void upload(event.target.files?.[0]); event.target.value = ""; }} />
    </label>
    <p>JPEG, PNG or WebP · up to 10 MiB. Select a new file to replace the image.</p>
    {previewURL && !broken && <Image className="admin-image-preview" src={previewURL} alt={kind === "covers" ? "Product cover preview" : "Homepage banner preview"}
      width={kind === "covers" ? 200 : 640} height={kind === "covers" ? 280 : 240} unoptimized onError={() => setBroken(true)} />}
    {broken && <p role="status">Preview unavailable. Check the image reference or upload a replacement.</p>}
    {progress !== null && <div role="status"><progress max={100} value={progress} aria-label="Image upload progress" />
      <span>{progress < 100 ? ` Uploading ${progress}%` : " Processing image…"}</span></div>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    <label>Image reference<input name={name} value={url} maxLength={500} disabled={progress !== null}
      onChange={event => { setUrl(event.target.value); setBroken(false); setNotice(""); }} placeholder="Upload an image or enter its existing reference" /></label>
  </div>;
}
