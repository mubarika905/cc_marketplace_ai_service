# FitTrackSuite · Phase 19 local release review

## Search visibility

The static preview contains 107 HTML pages. Of those, 104 pages have self-referencing canonical URLs with unique titles and descriptions. Three older help pages point to their current shipping, returns and privacy destinations. The audit parsed 111 JSON-LD blocks and checked internal anchor destinations on disk. It found no broken local targets or missing titles, descriptions or canonicals. The comparison page deliberately stays noindex. JSON parsing does not establish eligibility for a search feature.

Admin → Search insights → SEO audit lists shared titles, description text and keyword targets for active catalog and editorial pages. An overlap is a review prompt. A guide can answer sizing questions while a collection addresses a purchase. Preserve distinct intent. The monitor includes wholesale, policies and the size guide. Scheduled articles use the same visibility window as the public site.

Product image URLs accompany product pages in the live sitemap. Collection lists and FAQ answers have structured data. Product group offers remain restricted to payment mode. The preview blocks indexing. Set SITE_URL to the final HTTPS origin and enable ALLOW_INDEXING only for the launch build. Rebuild when changing those values because robots.txt is generated at build time. Verify the live sitemap, canonicals, indexing and Search Console after deployment.

## Security and operational checks

The Next.js server sets framing, referrer, content type and browser permission restrictions. Private responses use no-store. The content security policy limits embedding, objects, base URLs and form destinations. It is not a strict script nonce policy. Static export hosting needs its own response headers.

The JSON reader limits actual streamed bytes on checkout, community, service JSON, metrics, chat and quotation requests. Tests cover byte limits, access checks, sessions, login and recovery, order ownership, refunds, concurrent inventory, signed payment callbacks, private quote approvals and chat isolation. Installed production dependencies resolved locally. No external penetration test, live provider validation or independent security certification was performed.

## Sample performance

| Resource | Previous bytes | Current bytes | Reduction |
| --- | ---: | ---: | ---: |
| Homepage HTML | 53,240 | 42,607 | 20.0% |
| Shop HTML | 70,737 | 61,731 | 12.7% |
| Men's fleece hoodie HTML | 53,737 | 42,018 | 21.8% |
| Journal HTML | 38,558 | 38,558 | 0% |
| Default hero, 1280px candidate vs original | 205,298 | 45,206 | 78.0% |

These are uncompressed file sizes from sample builds. Browsers choose the hero candidate based on viewport and pixel density. Catalog reads are reused within a server render. The storefront receives a smaller set of related entries and avoids unused long-form copy.

## Recheck

Run npm run build:preview before npm run test:audit. Run npm run build and npm run test:storefront and npm run test:modules. Run scripts/headers-test.mjs against the production-mode demo server on localhost port 3200. The regression suite requires an isolated disposable local database. Never use live orders or customer records for tests.

## Keyword review priorities

The local sample dashboard reported 12 overlap groups. This is a heuristic based on page targets and text. No live US query-versus-URL data was available to show actual ranking competition.

| Query | Preferred purchase destination | Editorial angle |
| --- | --- | --- |
| wholesale hoodies | /wholesale/hoodies/ | Compare quote inclusions and cost per usable piece |
| bulk sweatpants | /wholesale/sweatpants/ | Plan a size mix and logo placement |
| wholesale tracksuits | /wholesale/tracksuits/ | Prepare the team roster for an order |
| men's fleece shorts | /mens-fleece-shorts/ | Choose inseam length and compare with pants |
| matching sweat sets | /sets/ | Coordinate colors and wash matching garments |
| wide leg fleece sweatpants | /wide-leg-fleece-sweatpants/ | Measure inseam and hem clearance |

Use the guide and collection editors to adjust intent when catalog or search evidence warrants it. Keep the general /shorts/ category focused on the entire range. Dedicated men's and women's pages can serve specific fit requests. No prior owner edits or recorded difficulty scores were overwritten.

## Browser check

Headless Chrome on localhost, at 390 and 1366 CSS pixels, loaded the homepage, shop, men's fleece hoodie, journal index, wholesale hoodie guide and women's fleece shorts collection. The final run measured 88–760 ms LCP and a maximum observed layout-shift sum of 0.00366. A separate 390px guide check delayed image requests by 650 ms with cache disabled and measured 0.00056 after reserving image space. An earlier run had registered duplicate observers and was discarded. No field INP or real US traffic was measured. The owner audit panel, search filter, refresh and SEO navigation passed at both widths.
