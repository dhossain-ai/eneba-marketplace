import { Suspense } from "react";
import Link from "next/link";
import { ProductCard, type Banner, type Product } from "../components";
import { Promotions } from "../promotions";
import { homeSection, type HomeSection } from "../home-data";
import { ProductSkeletons, PromotionSkeleton } from "../home-skeletons";

// Public HTML/data only. Cart, account, orders and checkout retain their existing private flows.
export const revalidate = 30;
export const maxDuration = 90;

async function PromotionalContent() {
  const result = await homeSection<Banner>("banners");
  if (result.error) return <p className="status-box" role="alert">Promotions are unavailable right now.</p>;
  return result.data.length ? <Promotions banners={result.data} /> : <p className="status-box">No promotions are available right now.</p>;
}

async function Products({ section, label }: { section: HomeSection; label: string }) {
  const result = await homeSection<Product>(section);
  if (result.error) return <p className="status-box" role="alert">{label} are unavailable right now. Please try again later.</p>;
  if (!result.data.length) return <p className="status-box">No {label.toLowerCase()} are available right now.</p>;
  return <div className="product-grid">{result.data.slice(0, 6).map(product => <ProductCard key={product.id} product={product} />)}</div>;
}

export default function Home() {
  return <main className="shell home-page">
    <h1 className="sr-only">KeyDistrict marketplace</h1>
    <section aria-label="Featured promotions" className="hero-section"><Suspense fallback={<PromotionSkeleton />}><PromotionalContent /></Suspense></section>
    <section className="market-section"><div className="section-heading"><h2 id="best-sellers">Best sellers</h2><Link href="/products">Explore all →</Link></div>
      <Suspense fallback={<ProductSkeletons label="Best sellers" />}><Products section="best-sellers" label="Best sellers" /></Suspense>
    </section>
    <section className="market-section"><div className="section-heading"><h2>Deals worth discovering</h2><Link href="/products?deals=true">Explore all →</Link></div>
      <Suspense fallback={<ProductSkeletons label="Deals" />}><Products section="deals" label="Deals" /></Suspense>
    </section>
  </main>;
}
