import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { information } from "../content";

type Props = { params: Promise<{ slug: string }> };
function getPage(slug: string) {
  return Object.hasOwn(information, slug) ? information[slug] : undefined;
}
export function generateStaticParams() {
  return Object.keys(information).map(slug => ({ slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getPage((await params).slug);
  return { title: page ? `${page.title} | KeyDistrict` : "Page not found | KeyDistrict", description: page?.intro };
}
export default async function InformationPage({ params }: Props) {
  const page = getPage((await params).slug);
  if (!page) notFound();
  return <main className="shell information-page">
    <Link className="information-back" href="/">← Back to the marketplace</Link>
    <article>
      <header><span className="eyebrow">KEYDISTRICT GUIDE</span><h1>{page.title}</h1><p className="information-intro">{page.intro}</p></header>
      {page.sections.map(section => <section key={section.title} id={section.id}>
        <h2>{section.title}</h2>{section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      </section>)}
      <nav className="information-actions" aria-label="Helpful links"><Link href="/products">Explore the catalog →</Link><Link href="/info/faq">Read the FAQ</Link><a href="https://github.com/dhossain-ai/eneba-marketplace">Project on GitHub ↗</a></nav>
    </article>
  </main>;
}
