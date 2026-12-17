"use client";
import {useEffect,useState} from "react";

import Link from "next/link";
import {CartLink} from "./cart-store";
import {BannerCard,ProductCard,type Banner,type Product} from "./components";
const api=process.env.NEXT_PUBLIC_API_BASE_URL!;

type State<T>={loading:boolean;data:T[];error:boolean};
function useSection<T>(path:string){const [state,setState]=useState<State<T>>({loading:true,data:[],error:false});useEffect(()=>{const controller=new AbortController();fetch(`${api}/api/v1/home/${path}`,{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return (await r.json()).data as T[]}).then(data=>setState({loading:false,data,error:false})).catch(()=>{if(!controller.signal.aborted)setState({loading:false,data:[],error:true})});return()=>controller.abort()},[path]);return state}
function Products({state,label}:{state:State<Product>;label:string}){if(state.loading)return <div className="skeleton-grid" role="status" aria-label={`Loading ${label}`}>{Array.from({length:6},(_,i)=><div className="skeleton-card" key={i}/>)}</div>;if(state.error)return <p className="status-box" role="alert">{label} are unavailable right now. Please try again later.</p>;if(!state.data.length)return <p className="status-box">No {label.toLowerCase()} are available right now.</p>;return <div className="product-grid">{state.data.slice(0,6).map(p=><ProductCard key={p.id} product={p}/>)}</div>}
export default function Home(){
const banners=useSection<Banner>("banners"),best=useSection<Product>("best-sellers"),deals=useSection<Product>("deals");
return <><header className="site-header"><div className="header-main shell"><Link className="brand" href="/" aria-label="KeyDistrict home"><span className="brand-mark">K<span>✦</span></span><span>KEY<span>DISTRICT</span></span></Link><form className="search" action="/products"><label className="sr-only" htmlFor="global-search">Search games</label><input id="global-search" name="q" placeholder="Search games, gift cards and more"/><button type="submit" aria-label="Search">⌕</button></form><div className="header-actions"><CartLink/></div></div><nav className="nav shell" aria-label="Main navigation"><Link href="/products?kind=game_key">All games</Link><Link href="/products?platform=steam">Steam</Link><Link href="/products?kind=gift_card">Gift cards</Link><Link href="/products?sort=price_asc">Deals</Link></nav></header>
<main className="shell"><div className="intro"><div><h1>Play more. Spend less.</h1><p>Discover digital game keys from independent sellers.</p></div><span className="intro-pill">⚡ Digital delivery</span></div>
<section aria-label="Featured promotions" className="hero-section">{banners.loading?<div className="banner-skeleton" role="status">Loading promotions…</div>:banners.error?<p className="status-box" role="alert">Promotions are unavailable right now.</p>:banners.data.length?<div className="banner-grid">{banners.data.map(b=><BannerCard key={b.id} banner={b}/>)}</div>:<p className="status-box">No promotions are available right now.</p>}</section>
<section className="market-section"><div className="section-heading"><h2>Best sellers</h2><Link href="/products">Explore all →</Link></div><Products state={best} label="Best sellers"/></section>
<section className="market-section"><div className="section-heading"><h2>Deals worth discovering</h2><Link href="/products?sort=price_asc">Explore all →</Link></div><Products state={deals} label="Deals"/></section></main><footer><div className="shell"><strong>KEYDISTRICT</strong><span>Fictional marketplace demo · Prices in EUR</span></div></footer></>}
