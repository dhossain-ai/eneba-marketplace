import Image from "next/image";
import Link from "next/link";
import { Newsletter } from "./newsletter";

const groups = [
  { title: "About KeyDistrict", links: [
    ["About us", "/info/about"], ["Contact us", "/info/contact"],
    ["Trust and transparency", "/info/trust"], ["GitHub repository", "https://github.com/dhossain-ai/eneba-marketplace"],
  ] },
  { title: "Marketplace", links: [
    ["All games", "/products?kind=game_key"], ["Gift cards", "/products?kind=gift_card"],
    ["Best sellers", "/#best-sellers"], ["Latest deals", "/products?deals=true"],
  ] },
  { title: "Help", links: [
    ["FAQ", "/info/faq"], ["How to buy", "/info/how-to-buy"],
    ["How to activate a game", "/info/activation"], ["Refund policy", "/info/refunds"],
  ] },
  { title: "Community", links: [
    ["Gaming news", "/info/news"], ["Giveaways", "/info/giveaways"], ["Community information", "/info/community"],
  ] },
  { title: "Account", links: [
    ["My account", "/account"], ["My orders", "/orders"], ["Shopping cart", "/cart"],
  ] },
];
const payments = [
  ["visa", "Visa"], ["mastercard", "Mastercard"], ["paypal", "PayPal"],
  ["apple-pay", "Apple Pay"], ["google-pay", "Google Pay"], ["american-express", "American Express"],
];
const socials = [["facebook", "Facebook"], ["instagram", "Instagram"], ["x", "X"], ["discord", "Discord"], ["youtube", "YouTube"]];

export function StorefrontFooter() {
  return <footer className="storefront-footer" aria-label="KeyDistrict footer">
    <div className="shell">
      <div className="footer-payments">
        <div><strong>More ways to play.</strong><p>Payment showcase · All payments are simulated.</p></div>
        <ul className="payment-logos" aria-label="Illustrative payment methods">
          {payments.map(([slug, name]) => <li key={slug}><Image src={`/brands/${slug}.svg`} alt={name} width={60} height={40} /></li>)}
        </ul>
      </div>
      <nav className="footer-navigation" aria-label="Footer navigation">
        {groups.map(group => <div key={group.title}><h2>{group.title}</h2><ul>
          {group.links.map(([label, href]) => <li key={label}><Link href={href}>{label}</Link></li>)}
        </ul></div>)}
      </nav>
      <div className="footer-connect">
        <div className="footer-community">
          <h2>Find your next player two</h2>
          <div className="social-icons" aria-label="Social community information">
            {socials.map(([slug, name]) => <Link key={slug} href={`/info/community#${slug}`} aria-label={`${name} — demo community information`}>
              <Image src={`/brands/${slug}.svg`} alt="" width={20} height={20} />
            </Link>)}
          </div>
          <p>Our social channels are a demo. No official accounts yet.</p>
        </div>
        <Link className="footer-rating" href="/info/trust" aria-label="Illustrative rating: 4.8 out of 5. Demo data. Read about trust and transparency.">
          <span className="demo-label">ILLUSTRATIVE DEMO RATING</span>
          <div className="rating-line"><span className="rating-stars" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <span key={i}>★</span>)}</span><strong>4.8<span> / 5</span></strong></div>
          <p>Sample data only · No real customer reviews.</p>
          <p>No Trustpilot affiliation or verification.</p>
        </Link>
        <Newsletter />
      </div>
      <div className="footer-bottom">
        <Link className="brand" href="/" aria-label="KeyDistrict home"><span className="brand-mark">K</span><span>KEY<span>DISTRICT</span></span></Link>
        <span className="footer-locale">English / EUR</span>
        <div className="footer-legal"><Link href="/info/terms">Terms and conditions</Link><Link href="/info/privacy">Privacy notice</Link></div>
      </div>
      <div className="footer-disclaimer"><span>© {new Date().getFullYear()} KeyDistrict</span><p>Independent marketplace demo. Fictional keys, simulated payments. Brand names belong to their owners; no endorsement implied.</p></div>
    </div>
  </footer>;
}
