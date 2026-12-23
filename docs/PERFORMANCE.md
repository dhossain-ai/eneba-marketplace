# Homepage performance and motion

## Final production comparison

Application `dc048bb88ddb6d3e79e03ec7db1e8f8baaee7cbc`; [CI 51434415517](https://github.com/dhossain-ai/eneba-marketplace/actions/runs/51434415517) passed every job. Production alias readback resolved READY `dpl_58t64NZTioRMAvSGicGDjju2LuDz` at the matching commit. The same read-only lab script/profile produced:

| Visit | Before LCP | After LCP | Before image transfer | After image transfer |
|---|---:|---:|---:|---:|
| Mobile, fresh browser cache | 7.428s | 2.832s | 1,501,055 B | 147,017 B |
| Mobile, repeat | 0.824s | 0.508s | 0 B | 0 B |
| Desktop, fresh browser cache | 0.904s | 0.696s | 1,713,648 B | 237,891 B |
| Desktop, repeat | 0.664s | 0.304s | 840 B | 953 B |

Fresh mobile image transfer fell 90.2%, desktop 86.1%. Mobile hero discovery moved from 2,772ms to 692ms (desktop: 814ms to 153ms). The delivered hero was about 14.6 KB at 640px on mobile and 43.5 KB at 1280px on desktop, with automatic JPEG XL negotiation (`image/jxl`) in this Chromium build. The explicit WebP-capable probe separately received WebP. Exact format and byte count depend on browser/source/derived-asset cache. Final browser homepage API requests: zero on all four visits; data is already in public HTML. Warm-repeat image byte differences under 1 KB are header/revalidation noise, not meaningful payload savings or regression.

These are paired lab samples, not repeated-run statistics or field CWV. Existing CDN-derived variants were warm in the final run; first-time Cloudinary transformations can add latency. General network/CPU variance still applies. The free Render service itself was not made faster and can still sleep; the existing cached homepage avoids waiting for it while public revalidation proceeds. A second 16-minute idle test of the final homepage was not run. Cached prices/stock remain informational.

Live Chromium acceptance passed 390/768/1440, with actual catalog data and decoded artwork, priority/lazy responsive images, auto/manual/reduced-motion behavior, product seller offers, one shared footer and unchanged admin separation. Critical public content also remained visible with JavaScript disabled. Guest production orders still returned 401 with `Cache-Control: no-store`. Desktop screenshots were visually reviewed; no sign-in, purchase, admin edit, database update or external subscription occurred. Private final results: `.cache/performance-after.json` and `.cache/homepage-evidence/live-*`. A documentation-only follow-up uses the identical application code through the same CI pipeline.

## Measurement method (2026-12-23)

Read-only Chromium lab visits to the actual production site, using `frontend/tests/homepage-performance.cjs` and an external Playwright Core installation. Each viewport uses a fresh browser context for visit 0 and the same context for the warm repeat. Mobile: 390×900 CSS pixels, DPR 1, fixed 150 ms network latency, 1.6 Mbps download and 4× CPU slowdown. Desktop: 1440×900, DPR 1, unthrottled local connection/CPU. LCP candidates and the CDP network waterfall are recorded through eight seconds after the first product appears, without scrolling or input. This is a small lab sample, not field Core Web Vitals or a guarantee for every device/connection.

Private raw evidence: `.cache/performance-before.json`, `.cache/api-before.json`, `.cache/api-cold-start.json`, `.cache/cloudinary-optimized-probe.json`, `.cache/homepage-evidence`. Raw waterfalls contain only public request URLs/timings; request credentials are not captured.

## Baseline

| Visit | LCP | Image transfer |
|---|---:|---:|
| Mobile, fresh browser cache / warm API | 7.428 s | 1,501,055 B |
| Mobile, repeat | 0.824 s | 0 B |
| Desktop, fresh browser cache / warm API | 0.904 s | 1,713,648 B |
| Desktop, repeat | 0.664 s | 840 B |

The first banner was a CSS background discovered at 2.772 s. Its 138,899-byte original took another 4.643 s under the fixed mobile profile while other original-sized images competed for bandwidth. Homepage content was fetched by JavaScript after hydration through three Render requests; their initial mobile TTFBs were 626/976/1,212 ms. Repeat API TTFBs were about 458–474 ms. Direct sequential warm banner requests measured 1,056.6 ms on the first new connection, then 376.2 and 406.9 ms. These initial API samples were warm, so they do not prove a Render cold start.

The original HTML was already statically served, but did not contain the actual promotional/product content. Public API responses had no explicit Cache-Control header. Cloudinary originals used `fl_original` and `public, no-transform, immutable, max-age=2592000`; this browser/CDN cache explains much of the smoother repeat visit. Covers included full WebP downloads around 110–250 KB and a small SVG. There were no responsive Cloudinary width/format/quality transforms.

## Post-idle API probe

After 978 seconds without agent API requests, the first public banner request took 32,859.1 ms. The next three completed in 1,021.6, 948.9 and 396.9 ms, all HTTP 200 with the same 515-byte payload. This is consistent with a Render free-service cold start. External traffic cannot be ruled out, and no provider lifecycle event trace was collected, so this is an observed post-idle versus warm comparison rather than proof of a specific shutdown event.

## Implementation

- The homepage is a server-rendered, public-only ISR route with 30-second data/page revalidation. Only `/api/v1/home/banners`, `/best-sellers` and `/deals` are requested. No browser cookies or Authorization headers are forwarded. The page awaits the three concurrent results before rendering the complete cached snapshot, keeping independent empty/error handling. This avoids hiding the hero behind streamed replacement scripts. The production build seeds public content before visitors arrive.
- Next's static client router retention is reduced from its five-minute default to 30 seconds; dynamic retention remains zero. Fresh navigation normally picks up administrative changes around the next revalidation, plus origin processing time. Existing open pages and browser Back/Forward can retain their current view until refresh. There is no polling, keep-alive task or new cache service.
- Cached price/availability is discovery data only. Product offers, cart review, private account/orders and checkout retain their existing live Go API behavior and private/no-store boundaries. Checkout still validates price/stock in its transaction. Public stale-while-revalidate can show the last public snapshot while Render wakes or the origin is unavailable; this is not a purchase guarantee.
- The first banner is an actual responsive image with priority preload and high fetch priority. Other banners and all product artwork use native lazy loading. The Cloudinary loader requests `f_auto,q_auto,c_limit,w_*`, retains version/public IDs and bounds candidate sizes to 160–1920 pixels. It transforms only supported KeyDistrict upload paths; local, unrelated, signed or already transformed references retain existing delivery. No stored URL, original asset, migration or administrator preview is rewritten.
- The real 480-pixel banner probe delivered 8,558 B instead of the 138,432 B original body. Format/quality selection varies with browser support and source content. Candidate sizes are bounded to avoid creating unlimited derived variants.
- Automatic rotation advances every six seconds, stops temporarily on hover/hidden tabs, and stays paused after focus or manual navigation until explicitly resumed. Keyboard arrows, dots/buttons and native mobile scroll-snap/swipe remain available. Reduced motion disables automatic rotation and animated transitions. Card motion uses small CSS transforms and restrained shadows; shared catalog loading skeletons match the established card structure; the cached homepage renders its complete content directly.

## Render-delay refinement

The first deployment reduced fresh mobile image transfer to 146,846 B and eliminated browser homepage API calls, but measured 6.540s LCP. The image was discovered at 874ms and transferred early; the stored HTML still wrapped the hero in a hidden streamed Suspense segment. The final implementation awaits the complete cached snapshot before rendering. Critical hero/product content is tested visible with JavaScript disabled. Structured loading cards are reused in the catalog while its live API request is pending, rather than storing homepage skeletons in front of already cached content.

## Free-tier limits and verification

Render's free service can sleep after 15 minutes without inbound traffic and may take about a minute to start. ISR can hide this delay for an existing public homepage snapshot; it cannot eliminate first-use latency for uncached/live operations elsewhere. No hosting tier, provider configuration, paid service or dependency was changed. The existing Vercel project was read back with Fluid Compute enabled and a 300-second default; the homepage's 90-second limit accommodates its bounded 70-second origin request.

Local production-build acceptance covers four widths, rotation/pause/resume, focus/keyboard, swipe, visibility/reduced motion, SSR content and preload markup, lazy responsive images, fallback artwork and overflow. Separate real-window ISR tests cover changed admin-source content, single/empty promotions, empty product sections, origin failure and recovery, and credentials never forwarded. Simulated updates were observed after 31.012 seconds and 32.058 seconds in the final rebuilt suite. These are isolated loopback fixtures, not production edits. Footer regression also passed all four widths. Physical devices, non-Chromium engines and actual production checkout are not part of this performance acceptance.

Sources: [Cloudinary optimization](https://cloudinary.com/documentation/image_optimization), [Next.js 15 caching](https://nextjs.org/docs/15/app/guides/caching), [Next.js 15 image priority](https://nextjs.org/docs/15/app/api-reference/components/image#priority), [Next.js 15 router retention](https://nextjs.org/docs/15/app/api-reference/config/next-config-js/staleTimes), [Render free services](https://render.com/docs/free), [Vercel duration limits](https://vercel.com/docs/functions/limitations), [WAI carousel animation](https://www.w3.org/WAI/tutorials/carousels/animations/).
