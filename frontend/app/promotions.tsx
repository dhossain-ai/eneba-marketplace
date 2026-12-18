"use client";

import {useRef, useState} from "react";
import type {Banner} from "./components";

export function Promotions({banners}: {banners: Banner[]}) {
  const [active, setActive] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const current = Math.min(active, banners.length - 1);
  function select(index: number) {
    const next = (index + banners.length) % banners.length;
    setActive(next);
    const element = strip.current;
    if (element && element.scrollWidth > element.clientWidth) {
      element.scrollTo({left: next * element.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    }
  }
  return <div className="promotions" onKeyDown={event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      select(current + (event.key === "ArrowRight" ? 1 : -1));
    }
  }}>
    <div className="promo-strip" ref={strip} onScroll={event => {
      const element = event.currentTarget;
      if (element.scrollWidth > element.clientWidth) setActive(Math.round(element.scrollLeft / element.clientWidth));
    }}>
      {banners.map((banner, index) => <a key={banner.id} href={banner.target_path}
        className={`promo-panel ${current === index ? "is-active" : ""}`}
        onMouseEnter={() => {if (matchMedia("(hover: hover) and (min-width: 901px)").matches) setActive(index);}}
        onFocus={() => select(index)}>
        {banner.image_url && <div className="promo-image" style={{backgroundImage: `url(${JSON.stringify(banner.image_url)})`}}/>}
        <div className="promo-copy"><h2>{banner.title}</h2><span className="cta">Explore game →</span></div>
      </a>)}
    </div>
    {banners.length > 1 && <div className="promo-controls">
      <button type="button" aria-label="Previous promotion" onClick={() => select(current - 1)}>‹</button>
      {banners.map((banner, index) => <button key={banner.id} type="button" aria-label={`Show ${banner.title}`} aria-pressed={current === index} onClick={() => select(index)}><span/></button>)}
      <button type="button" aria-label="Next promotion" onClick={() => select(current + 1)}>›</button>
    </div>}
  </div>;
}
