"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Banner } from "./components";
import { cloudinaryLoader, isCloudinaryImage } from "./image-delivery";

export function Promotions({ banners }: { banners: Banner[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [visible, setVisible] = useState(true);
  const strip = useRef<HTMLDivElement>(null);
  const current = Math.min(active, Math.max(0, banners.length - 1));
  const rotating = banners.length > 1 && !paused && !hovered && !focused && !reduced && visible;

  const select = useCallback((index: number, instant = false) => {
    if (!banners.length) return;
    const next = (index + banners.length) % banners.length;
    setActive(next);
    const element = strip.current;
    if (element && element.scrollWidth > element.clientWidth) {
      element.scrollTo({ left: next * element.clientWidth, behavior: instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
  }, [banners.length]);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReduced(preference.matches);
    const visibility = () => setVisible(!document.hidden);
    motion(); visibility();
    preference.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => { preference.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = setTimeout(() => select(current + 1), 6000);
    return () => clearTimeout(timer);
  }, [rotating, current, select]);

  useEffect(() => {
    const resize = () => {
      const element = strip.current;
      if (element && element.scrollWidth > element.clientWidth) element.scrollTo({ left: current * element.clientWidth, behavior: "instant" });
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [current]);

  function manual(index: number) { setPaused(true); select(index); }
  return <div className="promotions" role="region" aria-roledescription="carousel" aria-label="Featured games"
    onMouseEnter={() => { if (matchMedia("(hover: hover)").matches) setHovered(true); }} onMouseLeave={() => setHovered(false)}
    onFocusCapture={event => { setFocused(true); if (!(event.target as HTMLElement).closest(".rotation-control")) setPaused(true); }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
    onPointerDown={event => { if (!(event.target as HTMLElement).closest(".rotation-control")) setPaused(true); }}
    onWheel={() => setPaused(true)}
    onKeyDown={event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault(); manual(current + (event.key === "ArrowRight" ? 1 : -1));
      }
    }}>
    <div className="promo-strip" ref={strip} aria-live={rotating ? "off" : "polite"} onScroll={event => {
      const element = event.currentTarget;
      if (element.scrollWidth > element.clientWidth) setActive(Math.min(banners.length - 1, Math.max(0, Math.round(element.scrollLeft / element.clientWidth))));
    }}>
      {banners.map((banner, index) => <a key={banner.id} href={banner.target_path}
        className={`promo-panel ${current === index ? "is-active" : ""}`} aria-label={`${banner.title}, promotion ${index + 1} of ${banners.length}`}
        onMouseEnter={() => { if (matchMedia("(hover: hover) and (min-width: 901px)").matches) select(index); }}
        onFocus={() => select(index, true)}>
        {banner.image_url && <div className="promo-image"><Image src={banner.image_url} alt="" fill
          loader={isCloudinaryImage(banner.image_url) ? cloudinaryLoader : undefined} unoptimized={!isCloudinaryImage(banner.image_url)}
          sizes="(max-width: 900px) calc(100vw - 28px), (max-width: 1440px) 76vw, 1080px"
          priority={index === 0} fetchPriority={index === 0 ? "high" : "auto"} loading={index === 0 ? undefined : "lazy"} /></div>}
        <div className="promo-copy"><h2>{banner.title}</h2><span className="cta">Explore game →</span></div>
      </a>)}
    </div>
    {banners.length > 1 && <div className="promo-controls">
      <button type="button" className="rotation-control" disabled={reduced} aria-label={reduced ? "Automatic rotation disabled for reduced motion" : `${paused ? "Resume" : "Pause"} automatic promotion rotation`}
        onClick={() => setPaused(value => !value)}><span className="rotation-symbol" aria-hidden="true">{paused || reduced ? "▶" : "Ⅱ"}</span></button>
      <button type="button" aria-label="Previous promotion" onClick={() => manual(current - 1)}>‹</button>
      {banners.map((banner, index) => <button key={banner.id} type="button" aria-label={`Show ${banner.title}`} aria-pressed={current === index} onClick={() => manual(index)}><span /></button>)}
      <button type="button" aria-label="Next promotion" onClick={() => manual(current + 1)}>›</button>
    </div>}
  </div>;
}
