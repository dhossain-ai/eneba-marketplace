"use client";

import Image from "next/image";
import {useState} from "react";
import {Icon} from "./icons";
import {cloudinaryLoader, isCloudinaryImage} from "./image-delivery";

export type Product = {id:string;slug:string;title:string;kind:string;artwork_url:string|null;platform:string;region:string;from_price_cents:number|null;reference_price_cents:number|null;available:boolean};
export type Banner = {id:string;title:string;image_url:string|null;target_path:string};
export function euros(cents:number){return new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(cents/100)}
export function PriceDisplay({price,reference}:{price:number|null;reference:number|null}){if(price===null)return <span className="unavailable">Sold out</span>;const discount=reference&&reference>price?Math.round((reference-price)*100/reference):0;return <div className="price"><strong>{euros(price)}</strong>{discount>0&&<><span className="reference">{euros(reference!)}</span><span className="discount">−{discount}%</span></>}</div>}

export function ProductArtwork({url, sizes = "(max-width: 600px) 220px, 300px"}: {url: string | null; sizes?: string}) {
  return <ArtworkImage key={url} url={url} sizes={sizes}/>;
}
function ArtworkImage({url, sizes}: {url: string | null; sizes: string}) {
  const [failed, setFailed] = useState(false);
  const src = failed || !url ? "/covers/catalog-demo.svg" : url;
  const optimized = isCloudinaryImage(src);
  return <Image src={src} alt="" width={400} height={560} sizes={sizes} loading="lazy"
    loader={optimized ? cloudinaryLoader : undefined} unoptimized={!optimized} onError={() => setFailed(true)}/>;
}

export function ProductCard({product:p}:{product:Product}) {
  return <a className="product-card" href={`/products/${p.slug}`}>
    <div className="cover"><ProductArtwork key={p.artwork_url} url={p.artwork_url} sizes="(max-width: 520px) 46vw, (max-width: 760px) 31vw, (max-width: 1100px) 23vw, 240px"/><span className="card-reveal">{p.available ? "Compare offers" : "View details"} →</span></div>
    <div className="card-content">
      <div className="labels"><span><Icon name="platform" width="14" height="14"/>{p.platform}</span><span><Icon name="globe" width="14" height="14"/>{p.region}</span></div>
      <h3 title={p.title}>{p.title}</h3>
      <div className="card-price-label">{p.from_price_cents !== null ? "From" : "Availability"}</div>
      <PriceDisplay price={p.from_price_cents} reference={p.reference_price_cents}/><span className="card-mobile-action">{p.available ? "Compare offers" : "View details"} →</span>
    </div>
  </a>;
}
