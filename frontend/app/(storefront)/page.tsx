import Link from "next/link";
import { ProductCard, type Banner, type Product } from "../components";
import { Promotions } from "../promotions";
import { homeSection } from "../home-data";

// Public HTML/data only. Resolve the snapshot before rendering: no hidden streamed hero.
export const revalidate = 30;
export const maxDuration = 90;

type Result<T> = { data: T[]; error: boolean };
function Products({ result, label }: { result: Result<Product>; label: string }) {
  if (result.error) return <p className="status-box" role="alert">{label} are unavailable right now. Please try again later.</p>;
  if (!result.data.length) return <p className="status-box">No {label.toLowerCase()} are available right now.</p>;
  return <div className="product-grid">{result.data.slice(0, 6).map(product => <ProductCard key={product.id} product={product} />)}</div>;
}

export default async function Home() {
  const [banners, best, deals] = await Promise.all([
    homeSection<Banner>("banners"), homeSection<Product>("best-sellers"), homeSection<Product>("deals"),
  ]);
  return <main className="shell home-page">
    <h1 className="sr-only">KeyDistrict marketplace</h1>
    <section aria-label="Featured promotions" className="hero-section">{banners.error
      ? <p className="status-box" role="alert">Promotions are unavailable right now.</p>
      : banners.data.length ? <Promotions banners={banners.data} /> : <p className="status-box">No promotions are available right now.</p>}
    </section>
    <section className="market-section"><div className="section-heading"><h2 id="best-sellers">Best sellers</h2><Link href="/products">Explore all →</Link></div>
      <Products result={best} label="Best sellers" />
    </section>
    <section className="market-section"><div className="section-heading"><h2>Deals worth discovering</h2><Link href="/products?deals=true">Explore all →</Link></div>
      <Products result={deals} label="Deals" />
    </section>
  </main>;
}
