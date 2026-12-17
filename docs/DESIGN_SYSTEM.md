# Design system — KeyDistrict

## Phase 2 implementation (2026-12-17)
The storefront uses semantic CSS variables in `frontend/app/globals.css` for background, surfaces, borders, text and yellow CTA. Shared `ProductCard`, `PriceDisplay` and `BannerCard` are in `frontend/app/components.tsx`. Product sections use a six column desktop grid, four columns below 1100px, three below 760px and two below 520px. Original SVG covers and banner art are under `frontend/public`. Prices use EUR formatting; discount labels are computed from the API's stored reference and lowest available offer prices. The header has one search field and one navigation row. Account controls retain the Phase 1 Supabase flow. Screenshots: `docs/screenshots/phase2-desktop.png` and `phase2-mobile.png`. The mobile Chrome capture appears cropped from a wider layout, so a true device-emulated 390px review remains open.

## Confirmed direction
Original KeyDistrict brand; distinct Eneba-inspired gaming marketplace. Purple identity with yellow CTAs, strong information hierarchy, dense but readable desktop catalog, restrained radii, consistent spacing, compact portrait cover images, authentic price hierarchy. Avoid excessive gradients, animation and redundant navigation. EUR only. Steam activation available. Show actual stored reference-price comparisons only when higher than current price. No Eneba logo/name as customer-facing branding.

## Working tokens (proposed baseline; not sampled from mockup)
| Token | Value |
|---|---|
| brand / main background | #35116C |
| dark background | #241044 |
| elevated surface | #43217C |
| card surface | #2E1753 |
| text primary | #FFFFFF |
| text muted | #D9CCE9 |
| border | #765AA4 |
| CTA / CTA text | #F8E34F / #23123A |
| link/focus | #DCC8FF |
| success | #9BE3AE |
| error | #FFB8B8 |

Define semantic CSS variables; tune after actual contrast checks. Typography working default: Inter or equivalent modern sans; system fallback. Desktop H1 32–40px, H2 24–28px, card title 14–16px, body 16px, meta minimum 12–14px, price bold 20–24px. Mobile H1 26–32px. Use 4px spacing scale (4, 8, 12, 16, 24, 32, 48, 64), radius 4–8px, no unnecessary shadows. Use tabular price numerals.

## Responsive
Working breakpoints: 640/768/1024/1280px; six columns at wide desktop if legible, 3–4 intermediate and 2 mobile, single only when narrow or user zoom requires. Max content width ~1440px with centered layout and 12–24px gutters. Avoid horizontal overflow at 320px. Desktop header logo, single global search, navigable categories, account and cart. Mobile compact logo/account/cart, search prominent, menu for navigation; no duplicate platform shortcuts or currency selector. Filters accessible through a labeled mobile drawer with applied count and clear/apply actions; URL remains canonical. Hero uses cropped responsive artwork and legible text; no tiny desktop banner shrink. Product title wrap/clamp with accessible full name. Price current prominent; reference struck through, discount computed from same unit values. Platform/region and availability semantic text.

## Reusable components
Shell/Header/Search, navigation, banner, section heading/carousel or grid, ProductCard, PriceDisplay, PlatformTag, RegionTag, FilterPanel, SortSelect, Pagination, OfferRow, CartLine, checkout summary, form fields/auth dialog or page, StatusAlert, LoadingSkeleton, EmptyState, confirmation dialog, admin table/form. Use primitives customized to tokens, not raw default shadcn aesthetic. Interaction states hover, focus-visible, disabled, busy, error, success. Keyboard navigation, meaningful names, logical tab order, contrast, text zoom, reduced motion, touch targets ~44px, screen-reader announcements for async status. Avoid color-only meaning.

## Validation gate
Desktop concept direction approved; final mobile visual validation and exact tokens not confirmed in retrieved planning. Validate implementation screenshots at 320/390/768/1024/1440px with long names, price changes, filters, keyboard and slow/error states. Obtain owner approval for significant visual deviations; no extra design cycles for trivial adjustments.

Homepage refinement: product grids show up to six items per section; card titles wrap, artwork titles fit their bounds, and card spacing is compact. Browser viewport checks at 390, 768 and 1440 CSS pixels showed no document overflow. Screenshots are in docs/screenshots/refined-{390,768,1440}.png.

## Phase 6A account experience (2026-12-17)

The account page uses the existing Supabase session and Go order endpoints, shows the session email and three most recent order summaries, and links to owner-protected order details for keys. Account navigation is shared with the cart control. Sign-in and registration use one form on the account and cart pages; confirmation redirects require the target site URL to be allowed in Supabase Auth. Local return paths are validated; the existing cart merge and checkout flow remain authoritative. Browser and accessibility acceptance remains pending as documented in TESTING.


## Phase 6B admin interface

The `/admin` workspace uses the existing KeyDistrict purple surfaces and yellow primary actions. Its sidebar becomes wrapping navigation on narrow screens. Management tables preserve column labels in a keyboard-focusable scrolling region. Stock and visibility states use text labels, form errors appear beside the save controls, and successful writes refresh the affected list. The order view presents immutable purchase facts. The storefront keeps its existing layouts and homepage sections.
