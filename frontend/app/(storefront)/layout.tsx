import { StorefrontHeader } from "../storefront-header";
import { StorefrontFooter } from "../storefront-footer";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return <div className="storefront-layout">
    <StorefrontHeader />
    <div className="storefront-content">{children}</div>
    <StorefrontFooter />
  </div>;
}
