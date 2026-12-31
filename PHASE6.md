# FitTrackSuite | US search and measurement

Phase 5 remains deferred. These changes run in the existing Next.js store. The exported preview only contains public pages.

## Owner workflow

1. Open **Admin → Search insights**. Start with KD ≤ 40, then look for gaps under Uncovered. Click a term in Competitor overlap to filter the table. The four anonymous groups represent recurring domains in the recorded top three results. They do not identify clothing brands to shoppers.
2. Use **Blog** to edit, reorder, replace images or unpublish any of the 30 new buying and care guides. Six earlier guides remain. Bulk and custom buying examples are educational. Confirm wholesale terms before making sales promises.
3. Use **Landing pages** to edit or hide any of the eight new collections. These use women's fleece shorts and tracksuits, men's and women's sweat sets, fleece shirts and fleece sweatpants. Matching products must be active and their category published. The product category and gender determine membership.
4. In **SEO**, turn related links on or off. Change the related category and display order on guides to influence recommendations. Article links follow published content and product availability. Add extra private phrases to the keyword watchlist, one per line. Target keywords on public content records are automatically monitored.
5. Use **Run enabled checks** to update results. The scheduled maintenance route runs at 05:00 UTC with the existing CRON_SECRET. Each pass tests up to 20 public destinations on SITE_URL, oldest first, and flags invalid redirect destinations or collections without inventory matches. Coverage includes local images and generated destinations. It excludes external image hosts and form submissions. HTTP redirects count as reachable. A timeout may mean a protected deployment or an unavailable server.

## Data and prioritization

The December 2026 US general, wholesale and custom workbook extracts supplied 41 volume estimates and ten measured difficulty scores. A dash means unavailable. Ad competition is never substituted for organic difficulty. Uncovered means there is no exact normalized keyword target on a published entry or product name. A page can still rank for close variants. Search Console positions are query averages across the site.

| US query | Monthly estimate | KD | Buying guide |
| --- | ---: | ---: | --- |
| wholesale hoodies | 1,600 | 36 | /blog/wholesale-hoodies/ |
| bulk sweatpants | 480 | 38 | /blog/bulk-sweatpants/ |
| wholesale tracksuits | 210 | 39 | /blog/wholesale-tracksuits/ |
| bulk hoodies | 2,400 | 40 | /blog/bulk-hoodies/ |

## Connecting live services

- Verify the production property. Put GSC_PROPERTY, GSC_CLIENT_ID, GSC_CLIENT_SECRET and GSC_REFRESH_TOKEN in server environment settings. Use a read-only Search Console grant. GSC_PROPERTY must match the verified property, for example `sc-domain:fittracksuite.com`. Redeploy and enable daily sync in SEO. The [Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) reads up to 25,000 US queries over 28 days ending three days ago. Only matching terms are retained. Two successive snapshots show current and prior rolling averages. Missing rows are unknown. Failed sync preserves earlier snapshots.
- Set the GA4 ID in SEO if wanted. Optional local measurement runs on the storefront after consent. Browser counts can be blocked or repeated. Use Orders for financial totals. The 28-day panel shows approximate p75 for LCP, INP and CLS using aggregate buckets without customer details. Daily maintenance purges buckets older than 29 days. See [Web Vitals](https://web.dev/articles/vitals).
- Enable the feed and set an optional campaign label in SEO. Replace sample data, approve real products and verify variant SKU, manufacturer identifiers, pricing, currency, landing links and stock. Use the production URL from Search insights as a scheduled US source in Merchant Center. Configure shipping, tax and return settings there and check diagnostics against the [product data specification](https://support.google.com/merchants/answer/7052112). Do not submit the demo feed.
- Enable indexing only when launch content and policies are ready. Submit the production sitemap. External accounts, live ranking collection and product approvals require the production property.

## Local verification

Use an isolated local demo database and the production build on localhost port 3200 for integration tests. The tests temporarily change settings and write synthetic aggregate events. Never use customer data. Run `npm run build`, `npm run build:preview`, `npm run test:storefront` and `npm run test:phase6`. The Search Console test substitutes offline responses. Regenerate sample thumbnails with `node scripts/thumbs.mjs`.

The initial headless Chrome check used 390 px and 1366 px widths with no network throttling. Across /blog/, /blog/wholesale-hoodies/, /womens-fleece-shorts/ and /shop/, local LCP ranged from 176 to 668 ms. The highest observed layout shift sum was 0.00086. Repeat in production with real images and consented traffic. There is no field INP result yet.
