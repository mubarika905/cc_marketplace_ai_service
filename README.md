# FitTrackSuite

A Next.js storefront for US fleece apparel. The default demo uses 12 sample products, USD pricing and browser storage for saved items and the bag. The brand mark is in `app/store.tsx`. The generated campaign and catalog images in `public/` are for preview.

See [Phase 4](PHASE4.md) for sales features, admin controls and local verification.

## Local development

Use Node.js 24 and npm. From this directory, run `npm ci` and `npm run dev`. Open [My account](http://localhost:3000/account/) to create a test customer. Use 15 to 128 characters for the password; customers can sign in with their email or optional username.

When `MONGODB_URI` is empty, development starts an authenticated MongoDB replica set on loopback with a sample catalog and demo checkout. The first run may download the MongoDB binary. Accounts and demo orders persist in `.local/db`. Keep the entire ignored `.local/` directory private and use test data only. Run one local store at a time. The built demo on port 3200 uses the same data, with separate sign-in sessions.

Local verification and password reset messages stay on this machine. After signing up or requesting a link, run one of these commands in a second terminal, replacing the example address with your own test address.

```powershell
npm run mail:local -- address@example.com verify
npm run mail:local -- address@example.com reset
```

Open the printed link privately within 15 minutes. Run `npm run test:account` against the running local store to check sign-in, recovery, account isolation and database security settings.

For MongoDB Atlas, set `MONGODB_URI` and `MONGODB_DB` in the server's private environment or `.env.local`, then restart. Use a dedicated database user, verified TLS and restricted network access. Set `SITE_URL` to the exact browser origin, using HTTPS on a hosted store. Configure `RESEND_API_KEY` and `EMAIL_FROM` for real verification and reset mail. A configured URI skips local provisioning. Local accounts and orders are not copied to Atlas.

For a production check, run `npm run build` and `npm run start -- --hostname 127.0.0.1 --port 3100`. In a second terminal run `node scripts/smoke.mjs` against the default demo. This creates one demo order if a database is connected.

## Owner dashboard

Open the [owner guide](ADMIN.md) for admin password sign-in, inventory, order handling and deployment checks. The server dashboard lives at `/admin/`. For a private local store with an isolated database, run `npm run build`, then `npm run store:local`. Set `ADMIN_USERNAME` and `ADMIN_PASSWORD`, then run `npm run admin:local` from a second terminal to create the admin login.

## Catalog and images

Copy `.env.example` to `.env.local`. Keep secrets out of source control and browser bundles.

1. Set MONGODB_URI and MONGODB_DB for a dedicated database. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET locally for uploads.
2. Review `data/catalog.json`. Use unique URL-safe slugs and existing category keys. Prices are in dollars. Replace the sample photos and details before selling.
3. Optionally run `npm run seed`. This uploads missing product images under fittracksuite, creates a unique slug index and inserts new products as active with approved set to false and zero available units. Existing slugs and images are preserved. Add stock and edit the products through the dashboard.
4. With a database configured, demo mode reads active products from it and writes demoOrders containing item selections, quantities, totals in cents and demo codes. Without it, demo codes are temporary. The hero uses the local campaign image.

## Hosting

Use this folder as the Vercel project root with Node.js 24. `vercel.json` selects Next.js and the production build. Set SITE_URL to the exact HTTPS origin for each environment. Use CHECKOUT_MODE=demo and ALLOW_INDEXING=false during review. Keep SITES_PREVIEW unset. Use separate test and production databases.

The private Sites preview is a standalone export made by `npm run build:preview`. It renders the sample catalog to `out/`, skips server routes and simulates checkout in the browser. It cannot process payments or write orders.

## Checkout and launch

- Review every product, size chart, care instruction and promotional image. Confirm the US shipping offer, tax settings, returns, support and privacy terms. The example includes shipping in the item price.
- In a test environment, set CHECKOUT_MODE=stripe, STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Configure the hosted checkout provider for card payments, automatic tax and US shipping. Configure verified email delivery and register the signed checkout and refund events in the [owner guide](ADMIN.md) at `/api/webhook/` with the trailing slash. Expiration events release reserved stock.
- Payment mode requires MongoDB and shows only products with both active and approved set to true. Approve only reviewed records. The server calculates totals from the catalog and checks sizes and quantities. The webhook verifies the session and subtotal before marking an order paid. Fulfill only paid orders.
- Test payment, cancellation and delayed confirmation with test credentials. Configure live keys separately when ready. Use the dashboard to track fulfillment. Purchase carrier labels separately. Review the [admin guide](ADMIN.md) for refunds, notifications, promotions, SEO and encrypted backups.
- Set the final domain and SITE_URL, then enable ALLOW_INDEXING=true on the production deployment only. Check `/sitemap.xml` and submit it to search engines. Product markup appears in payment mode.

## Storefront merchandising

- In **Products**, add front, rear and detail photos for each color. Under **Pricing, specifications & search**, enter verified fabric, GSM, care, fit, model height and worn size. For a table, use one line per size and separate columns with `|`. Include units in the header, for example `Size | Chest (in) | Sleeve (in)`. Free-form charts are also supported.
- **Delivery** controls the shipping fee, free threshold, delivery estimate, return window, fee summary and full policies. A zero return window hides that field. Confirm all details before launch.
- **Store** manages Featured products and New arrivals. The homepage shows available styles. Best sellers come from paid orders with no recorded refunds. The reviews section uses published submissions from **Inbox**. Buyers submit ratings and fit feedback from their order history or a private guest tracking link.
- The bundled catalog uses illustrative photos in `public/samples/` and example measurements and materials in `lib/sample-details.ts` for previews. Payment mode reads approved product data without these sample additions.
- Run `npm run test:storefront` to check search, variants, stock, filters, recommendations, shipping and sample galleries.

## Search focus

The collection routes include fleece shorts, hoodies, sweatpants, matching sweat sets, tracksuits and fleece shirts. Product names and URLs target specific searches such as men's fleece shorts, women's fleece hoodies and men's cargo fleece sweatpants. Keep material claims accurate when replacing products. Research metrics stay outside the storefront.
