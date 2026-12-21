"use client";
import { useEffect, useRef, useState } from "react";
import { MediaSelector, MediaThumbnail } from "./media-selector";

export function ImageUpload({ name, initial = "", kind }: { name: string; initial?: string; kind: "covers" | "banners" }) {
  const [url, setUrl] = useState(initial);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => { if (open) restoreFocus.current = true; else if (restoreFocus.current) { trigger.current?.focus(); restoreFocus.current = false; } }, [open]);
  const label = kind === "covers" ? "Product cover" : "Banner image";
  const close = () => setOpen(false);
  return <div className={`admin-wide admin-image-upload ${kind}`}>
    <span>{label}</span><input type="hidden" name={name} value={url} />
    <MediaThumbnail url={url} alt={`${label} preview`} />
    <div className="admin-actions"><button ref={trigger} className="admin-button" type="button" onClick={() => setOpen(true)}>{url ? "Replace image" : "Choose image"}</button>
      {url && <button className="admin-button" type="button" onClick={() => setUrl("")}>Remove image</button>}</div>
    <p>{url ? "Save changes to publish this image." : "No image selected. The storefront will use its fallback."}</p>
    {open && <MediaSelector kind={kind} initial={url} onClose={close} onSelect={value => { setUrl(value); close(); }} />}
  </div>;
}
