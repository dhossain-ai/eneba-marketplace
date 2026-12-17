# Requirements — canonical product scope

Source: Eneba Intern Assignment 2027 (provided PDF). Complete within seven days of receipt and reply to registration email. Exact due date depends on receipt time; owner confirms it. Technical requirements: React (TypeScript preferred), PHP or Go backend (REST or GraphQL), any DB. AI strongly encouraged; be able to explain code. Required submission: GitHub, deployed public URL on free tier, full agent chat history (prompts and responses) in MD or conversation link. Specifications intentionally allow justified scope choices.

## Required customer journey
| ID | Requirement / acceptance |
|---|---|
| R01 | Homepage has banner, best sellers and deals; separate content queries/services or endpoints feed each block from backend/database. Frontend renders returned content; no hardcoded promotional or catalog content. Empty/error/loading states work independently. |
| R02 | Store lists products with pagination, platform, region and price filters, sort and name search. URL carries filter/search/sort state; refresh/back/share reproduce it. Invalid filter values handled. |
| R03 | Search available globally; case-insensitive partial name and reasonable typo tolerance; helpful no-results state. |
| R04 | Product details include artwork, description, platform, region, available seller offers, comparable price and stock; selected offer is explicit, out-of-stock not purchasable. |
| R05 | Guest can browse and build cart; sign-in required for checkout and order history; cart survives sign-in. Server reprices and validates stock before ordering; changed prices communicated with explicit reconfirmation. |
| R06 | Simulated checkout creates paid order and allocates exactly the purchased number of unique demo keys atomically; duplicate retries never duplicate orders or allocate more keys. Order history and keys accessible only to owner; no real payment. |
| R07 | Register, sign in/out, clear auth errors and protected routes; unauthorized data inaccessible through direct API calls. |
| R08 | Responsive, accessible, Eneba-inspired original KeyDistrict design. Purple identity, yellow CTA, EUR only, Steam among activation platforms; no redundant platform nav or currency switcher; discount from actual stored reference price. |
| R09 | Public deployed application and required submission evidence; clean setup and understandable architecture. |

## Approved extensions, after required flows
- Game keys and gift cards (gift-card denominations represented as products/variants); list actual supported platforms and regions from data.
- Optional wishlist for signed-in users; seeded seller ratings clearly demo data. No fabricated live customer feedback.
- Minimal admin: authorized operator manages products, sellers, offers, key inventory, homepage blocks and views orders. No seller portal; avoid refunds or editing paid orders.
- Demo content/artwork: original or appropriately licensed assets with attribution where applicable; fictional sellers and demonstration keys. Actual reference prices mean explicit reference values for demo products, not fabricated claims about live market discounts.
- Out of scope: live payments, real redemption, marketplace payouts, seller self-registration, multi-currency, complicated recommender systems, microservices, real reviews, production-grade fraud and refund workflows.

## Priority
All R01–R09 before optional polish/extensions. If deadline pressure arises, simplify admin UI and wishlist before core customer functionality, deployment or testing. Document limitations; do not present incomplete work as finished.
