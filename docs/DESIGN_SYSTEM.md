# Design system — KeyDistrict

## Homepage delivery and motion (2026-12-23)

Existing expanding promotional panels, mobile scroll-snap, content widths, color and typography remain. The first banner is a responsive priority image; other artwork is lazy. Promotions advance every six seconds and pause on hover, hidden tabs, focus and manual interaction; manual/focus pauses require explicit Resume. Native mobile swipe, arrows/dots and keyboard arrows remain; focus alignment is immediate to avoid a pending smooth-scroll race. Reduced-motion preference disables automatic rotation and animated transitions. Cards use small 180–240ms CSS transitions and restrained shadows. Cached homepage content renders directly before hydration; shared catalog loading cards use the established card dimensions, gutters and surfaces. No animation dependency added.

## Global storefront footer (2026-12-23)

The customer route-group layout renders one compact footer using existing purple/yellow tokens, typography and 1440px `.shell` gutters. Payment strip, five navigation columns, social information, an explicitly illustrative rating card and local newsletter simulation lead to branding, English/EUR and legal/demo notices. Navigation becomes two columns on mobile; community/rating/newsletter stack without horizontal scrolling. Native focus styles, labels, status announcements and local SVG alt text support keyboard and assistive use. The locale is an indicator, not an interactive control. Social icons lead to anchored local community information; there are no unrelated external accounts.

Unmodified payment SVGs come from the CC0 Payrexx payment-logos collection, with American Express and social SVGs from CC0 Simple Icons. Pinned upstream revisions and licenses are in `frontend/public/brands/*-SOURCE.txt` and `*-LICENSE.txt`. Underlying trademarks remain with their owners. No payment processing, Trustpilot endorsement, real customer rating, newsletter delivery or official social presence is claimed.

Media selector refinement: shared responsive native modal for upload/drop, HTTPS import and library selection, using current purple/yellow controls. Fixed header/footer keep Close/Cancel/Use image available while the body scrolls. Library uses four columns on desktop and two below 600px. Native modal focus containment plus explicit post-close focus restoration supports keyboard use; transfer and error states are announced. Parent forms preview the selected image and offer replacement/reference removal. Offers, inventory and admin orders show small inherited thumbnails with a local fallback. No additional image upload occurs for these views.

Cloudinary admin controls (2026-12-21): product/banner editors reuse the current purple panels, yellow Save actions, focus and error styles. The image field includes a responsive preview, labeled raster file input, transfer progress, processing status and announced success/error. Save remains disabled during upload; publication requires the existing Save action. Product previews retain portrait proportions; banners use a wider frame. Existing local references remain editable. See MEDIA.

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

## Competitive research checkpoint (2026-12-18; incomplete)

The live browser access host was unavailable. The Eneba text-only web retrieval reports JavaScript disabled, and the same retrieval could not access KeyDistrict. No rendered interactions, CSS properties, screenshots or genuine viewport checks were obtained. The user's desktop observations (accordion promotions, search backdrop, hover reveals, sidebar, detail layout, auth and cart preview; durations 150/250/300ms) remain **unverified inputs**, not measurements. Do not treat this checkpoint as a completed competitive audit.

Official [Eneba purchase guidance](https://www.eneba.com/us/support/article/how-to-buy-on-eneba) describes checkout review and delivery through the confirmation email or registered user's library. KeyDistrict's requirements instead specify simulated checkout and owner-protected demo keys; preserve that scope. No transaction or account was created.

### Research plan and provisional priorities

| Journey | Comparison to verify | Priority if confirmed |
|---|---|---|
| Home, category, search, catalog | Backend-fed sections, global search, URL filters, clear loading/empty/error states; compare suggestions and navigation | P0 for failures of R01–R03; P1 for visual clarity |
| Product and sellers | Readable artwork, explicit seller, platform, region, stock and price; compare offer selection | P0 for R04 failures; P1 for hierarchy |
| Cart, checkout, confirmation, library | Guest cart survives sign-in, price reconfirmation, owner-only demo keys; compare preview and public guidance | P0 for R05–R07 failures; P1 for usability |
| Login, registration, recovery | Compare form layout and error handling; recovery scope requires separate decision | P0 for R07 failures; P1 for clarity |
| Footer | Check wrapping, useful links and touch accessibility | P2 |

Responsive matrix: 360, 390, 768 and 1440 CSS pixels: **not inspected on either site**. At each width inspect navigation/search, hero, card density, filters, product stacking, purchase actions, cart/checkout, auth and footer; record actual `innerWidth`, screenshots and overflow. No sticky action or filter drawer is claimed to exist on Eneba without observation.

Motion: no computed values measured. Recheck user-supplied durations with computed transition property, duration, easing and delay; test keyboard focus, touch, closing, loading and `prefers-reduced-motion`. Recommendations: make revealed actions keyboard accessible, keep touch actions discoverable and suppress nonessential motion under reduced-motion preference.

Use the existing working tokens and component inventory above as proposals, not samples from Eneba. Prioritize requirement failures first, then product hierarchy and responsive navigation; defer animation polish. Do not introduce fake discounts, fabricated ratings, duplicate navigation or hardcoded homepage content.

Artwork: retain original fictional covers and product IDs/offer relationships. Commission or create original art, or use individually licensed assets with recorded provenance and terms. [IGDB API documentation](https://api-docs.igdb.com/) describes metadata access, local caching and attribution/partnership conditions; API access alone does not establish rights to redistribute every image. Assess individual image rights before use, store approved assets locally, and never hotlink. Fictional products should retain fictional metadata rather than being incorrectly matched to real titles.

Next: restore browser access and complete the full two-site viewport and journey matrix, measured CSS/motion, private evidence capture and page-by-page comparison before implementation.

## Live competitive research continuation (2026-12-18)

**Evidence status:** direct rendered observations below are a focused sample, not full acceptance testing. Viewport override was checked via `innerWidth`; `documentElement.scrollWidth` measures 7–15px less than viewport due to scrollbar. No crop was used. Location defaults selected RON on Eneba; KeyDistrict remains EUR-only. Live data and promotions change.

| Width | Eneba homepage observed | KeyDistrict homepage observed |
|---|---|---|
| 360 | Menu, logo and search/cart/account icons; four narrow promotional panels; icon category strip; recommendation cards become horizontal rows | Logo/account/cart, search on its own row, category row; two skeleton columns while data was loading |
| 390 | Same compact navigation with wishlist; four banners, horizontally arranged category icons; search opens trending list and typed results | Same stacked header; two skeleton columns; no horizontal document overflow observed |
| 768 | Compact icon header, four panels, horizontal category strip and three gift-card tiles | Desktop-style search/header and category row; four skeleton columns |
| 1440 | Full search and desktop category bar, expanded first banner with adjacent narrow panels; recommendation cards in columns | Full search/header, six skeleton columns |

Home skeletons were observed during initial loading; catalog subsequently loaded 14 results. This does **not** prove a persistent homepage failure. Test slower connections and failure handling separately. At 390 on catalog, KeyDistrict's filter disclosure initially expanded, placing fields ahead of results; Eneba's Sort and filter button opens a left overlay with collapsible groups and a bottom Show results action. KeyDistrict price inputs are labeled in cents: prefer user-facing euros with clear validation while preserving server cents. No actual filter selection or URL/history behavior was verified.

| Journey | Direct observation and comparison | Action |
|---|---|---|
| Search | Eneba mobile search opens trending queries; typing “elden” returned query suggestions, matching products and show-all count. KeyDistrict has a prominent search input; suggestions were not tested. | P1: explore accessible suggestions only if justified; P0: independently verify required search and no-results behavior. |
| Product / seller | Eneba 390 stacks compact cover/title, featured offer and purchase controls, then activation and region information; 26 additional offers listed seller, price and ratings. KeyDistrict 390 stacks large original cover, title, EUR price and two explicitly labelled demo seller offers with availability and add-to-cart. | P1: improve purchase/offer hierarchy and cross-page shell consistency; retain demo rating labels and real offer data. Sticky purchase behavior was not verified. |
| Cart | Eneba 390 empty cart is a focused illustration/message and return CTA. KeyDistrict empty cart shows subtotal and embedded sign-in. Adding a guest offer updated cart count and eventually showed item and €17.99 subtotal; immediately after navigation count was 1 while subtotal briefly displayed €0.00 and item was absent. | P0 candidate: verify loading regression under throttling; do not present a definitive empty or zero total until cart data resolves. No checkout submitted. |
| Auth | Eneba desktop login has a compact elevated panel and email magic link; 390 registration stacks email, optional marketing and social options. KeyDistrict cart switches between email/password sign-in and registration. | P1: consistent focused form hierarchy and contextual continuation; do not add providers or alter auth architecture based on this comparison. Recovery was not tested. |
| Checkout / library | Official [purchase guide](https://www.eneba.com/us/support/article/how-to-buy-on-eneba) describes order review; [key delivery guide](https://www.eneba.com/support/article/where-to-find-purchased-product-key) says registered users can view keys in My Library or receive them by email. Signed-in and confirmation screens were not inspected. | P0: verify simulated checkout, owner-only demo key access and retry safety against R05–R07; never introduce real payments or email delivery as assumed scope. |
| Footer | Eneba has grouped help/company links and locale controls; KeyDistrict home footer is minimal. | P2: consider useful assignment-relevant links without introducing unnecessary features. Mobile footer layout was not fully inspected. |

**Measured CSS at Eneba 1440 homepage:** sampled visible header elements use `metropolis, Arial, Helvetica, sans-serif`; navigation 16px/16px, weight 600, and `color`/`background` transitions 0.15s ease-in-out; search input 19px/19px weight 800 and 55px high; sampled icon controls 44px wide and 56px high. This is a sample, not a complete token extraction. The existing KeyDistrict working token table remains the recommended starting point; validate contrast and responsive typography before changing values. No copied font or assets are proposed.

**Motion evidence:** measured desktop navigation transition above; 150ms banner hover, 250ms expansion and 300ms card transform remain user-provided estimates, not measured here. Search, drawer and registration state changes were observed, but their timing/easing, close behavior, keyboard focus and reduced motion were not measured. Recommend testing keyboard and touch equivalents, visible focus, and reduced-motion behavior before specifying animation values.

**Implementation checklist (research recommendations, not authorization to implement):**
- [ ] P0: investigate transient misleading cart subtotal and verify required flows, independent loading/error states, URL navigation and owner-only key access.
- [ ] P1: compact mobile filter entry with clear active state, accessible close/apply and focus management; express prices in EUR for customers.
- [ ] P1: unify storefront and product/cart header, improve seller comparison and make search/navigation practical by keyboard and touch.
- [ ] P1: reuse Shell, Search, ProductCard, PriceDisplay, FilterPanel, OfferRow, CartLine, AuthForm and StatusAlert primitives; preserve backend-driven homepage and original artwork.
- [ ] P2: refine motion and footer only after measured behavior and accessibility checks.

**Limitations:** no complete cross-width journey matrix, no populated Eneba cart preview, checkout, recovery, confirmation or signed-in pages, no live error-state induction, and no comprehensive visual/motion measurements. No reference screenshots were committed; rights for redistribution were not assessed. No credentials entered, orders placed, inventory consumed, data modified or deployment changed. A complete audit still requires these checks.

## Phase 7A shared storefront foundation (2026-12-18)

The shared root layout mounts one storefront header for customer routes, including order details, with the admin workspace retaining its own navigation. `StorefrontHeader` reuses the established category URLs and cart/account provider, reflects active links, and keeps the URL search value on catalog pages. At 900px and below, the search occupies a full second row, icon controls retain accessible names and the single category row scrolls horizontally. The cart badge uses tabular numerals and a brief scale transition.

| Foundation | Implemented value |
|---|---|
| Background / header | #35166a / #28114e |
| Surface / raised surface | #402478 / #50338b |
| Border / muted text | #8065ad / #e2d6f1 |
| CTA / CTA ink | #f8e34f / #23123a |
| Success / info / warning / error | #a5e8b8 / #b6d6ff / #ffe599 / #ffb8b8 |
| Typography | Locally bundled Montserrat Variable with Arial/Helvetica fallback, 15px body at 1.55 line height; headings 26–40px and 21–26px; 800 display/price weight |
| Space / radius | 4/8/12/16/24/32px; 4/6px radius |
| Container / controls | 1440px maximum, 12–24px fluid gutters, 44px minimum control height |
| Motion | 150/250/300ms, cubic-bezier(.2,.8,.2,1); reduced motion override |

Theme aliases are available to Tailwind. Existing ProductCard, PriceDisplay, BannerCard, AuthForm, status boxes, skeletons and form styling are retained and aligned to the new tokens. Shared SVG icons support search, cart and account. Native dialog/drawer surface styles are available for later phases; no new dialog interaction is wired. Promotional artwork and page-specific redesigns remain deferred. The visual values are implementation decisions, subject to contrast and browser review.

Cart fixes: the guest cart's product/offer resolution is bound to the exact guest item snapshot; a new snapshot cannot display a prior subtotal. Current request errors suppress the subtotal and show feedback. A genuinely empty cart still resolves immediately after initial storage/auth loading. No change to payment or key allocation.

Visual acceptance remains open. Browser host unavailable; native Chrome showed the local homepage with loaded content and the new header, but a foreground overlay prevented reliable capture and device emulation. No genuine 320/360/390/768/1024/1440 viewport results or representative screenshots were obtained for Phase 7A. Prior research screenshots and coverage refer to the earlier deployment.

### Phase 7A visual acceptance update (2026-12-18)

Headless Playwright resolved the previous browser limitation. The final implementation was checked on all five requested pages at 320/360/390/768/1024/1440 CSS pixels, with 15 representative full-page screenshots reviewed. The acceptance fixes give quantity fields a visible white surface and 44px height, use yellow for primary auth/add-to-cart actions, separate the cart subtotal and sign-in section, restore the 900px account container, constrain auth panels, and align current prices and comparison rows within narrow cards. Navigation targets are at least 44px high. This is a bounded visual refinement; artwork, promotion layout, catalog filter redesign and checkout behavior remain deferred. See TESTING for measured results and evidence paths.
## Phase 7B original artwork and storefront interaction (2026-12-18)

Homepage promotions sit immediately beneath navigation. Desktop panels expand on hover, focus and explicit controls; smaller viewports use native horizontal scroll snapping with previous/next and individual promotion buttons. The controls support arrow keys and indicate the selected promotion. Three independent homepage content requests retain their loading, empty and error states. The existing deals sort destination remains the Phase 7C backlog.

Shared product cards use 5:7 portrait frames, two-line titles, platform and region indicators with text, a From price label and real stored reference comparisons. The card opens the product page for explicit seller selection. Pointer hover and keyboard focus reveal the action; touch layouts show it below the cover. Missing or failed artwork uses the original catalog SVG. Motion uses the existing 150/250/300ms tokens and reduced-motion override. Purple, Montserrat and yellow primary actions remain the approved identity.

### Artwork inventory

The owner supplied `KeyDistrict-artwork.zip` and its extracted folder. The two approved covers from Antigravity (Gemini 4 Hydrogen / Nano Banana, commit `43c7849`) were retained byte-for-byte. The remaining originals are supplied ChatGPT image-generation artwork; individual generation prompts and full session export are pending owner recovery. All supplied WebPs were inspected through a contact sheet. No recompression was performed. Covers are 750 × 1050; banners are 1920 × 600. Banner artwork has no embedded title; titles and links come from the API.

| Asset (filename) | Bytes |
|---|---:|
| `covers/nebula-quest-demo.webp` | 109612 |
| `covers/orbit-fall.webp` | 174834 |
| `covers/ember-vault.webp` | 249050 |
| `covers/chrome-horizon.webp` | 234584 |
| `covers/echoes-of-aster.webp` | 200366 |
| `covers/lantern-isle.webp` | 225106 |
| `covers/rift-runner.webp` | 219610 |
| `covers/solar-drift.webp` | 198938 |
| `covers/starlight-pass.webp` | 245602 |
| `covers/quiet-frontier.webp` | 250970 |
| `covers/lost-circuit.webp` | 265138 |
| `covers/arcade-credit-10.webp` | 85672 |
| `covers/arcade-credit-25.webp` | 94280 |
| `banners/nebula.webp` | 138432 |
| `banners/ember.webp` | 169244 |

Moss & Moon was absent from the source archive; its existing SVG remains. All original SVGs are preserved. The gift-card artwork is denomination-specific; the displayed selling price still comes from current offers. The database migration updates unchanged demo URLs only, and the seed uses new references on insert. Deploy assets before applying the migration after owner approval.

## Phase 7C discovery (implementation checkpoint)

Autocomplete uses the existing catalog endpoint, debounces requests and cancels obsolete queries. Catalog filters use collapsible groups and a native mobile modal; customer-entered decimal EUR values are converted to integer cents in URL parameters. Product details display an explicitly selected seller and bounded quantity. See PROGRESS for incomplete acceptance.

## Phase 7D customer experience

The customer cart uses original cover artwork, seller and available platform/region metadata, a bounded 44px quantity stepper, unit and line prices, and a separate order summary. At narrow widths the summary follows stacked line cards. Guest resolution continues to gate totals. The guest checkout action goes through the branded account form with a safe return path. Auth forms have password visibility, submit feedback and existing confirmation handling. Account overview shows recent receipt summaries and account details. Orders & Library leads to protected purchased-product details with initially masked demo keys and copy confirmation. The order contract has no product slug or artwork URL in immutable purchase snapshots, so order details use the stored product, platform, region and seller labels without joining a current catalog record. Shared purple surfaces, yellow primary actions, Montserrat, existing artwork, focus and reduced-motion styles are retained.

Checkout review aligns item totals with price and inventory warnings and uses a primary simulated payment action and secondary decline test action. Interrupted attempts retain and replay the existing per-account session-storage snapshot. See TESTING for fixture and isolated database acceptance.
