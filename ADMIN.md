# FitTrackSuite owner guide

The full Next.js application includes a single-owner dashboard at `/admin/`. The static Sites preview contains the sample storefront only. Its browser-only checkout cannot send orders to this dashboard.

## Try the local store

For development, run `npm run dev` with an empty `MONGODB_URI`. Open [customer accounts](http://localhost:3000/account/) or the [admin dashboard](http://localhost:3000/admin/). The admin account command below uses the running store's origin. Stop development before starting the built demo on port 3200.

Use Node.js 24. In the project directory run `npm ci` for a new installation, then run these commands.

```powershell
npm.cmd run build
npm.cmd run store:local
```

Leave the terminal running. The first start downloads a MongoDB binary and creates a loopback-only database. This local demo has its own sample quantities, uploaded photos and demo orders. Data persists in the ignored `.local/` directory on this computer. Keep this directory private. Never deploy it or put customer data in it.

1. In a second terminal, set `ADMIN_USERNAME` and `ADMIN_PASSWORD`, then run `npm.cmd run admin:local`.
2. Open [local admin sign-in](http://localhost:3200/admin/) and sign in with that username and password.
3. Open [the local shop](http://localhost:3200/) to review changes or place a demo order. Select **Refresh** in the dashboard to load new orders. Demo orders leave stock unchanged.

## Set up the hosted application

1. Deploy the full Next.js project from this folder. Set `SITE_URL` to the exact HTTPS origin visitors will use. Redirect alternate domains to that origin. Leave `LOCAL_STORE` and `SITES_PREVIEW` unset.
2. Use a separate MongoDB replica set or managed cluster supporting transactions for each environment. Configure `MONGODB_URI` and `MONGODB_DB` with a database-scoped account and allow access only from authorized networks. Keep the URI and the hosting credentials server-side.
3. Set the three Cloudinary values in `.env.example` as server environment variables. Keep checkout in demo mode and indexing off until testing ends.
4. In a trusted local checkout, configure the matching server origin and database in `.env.local`. Set `ADMIN_USERNAME`, `ADMIN_EMAIL` (optional) and `ADMIN_PASSWORD` in the process environment, then run `npm run admin:user`. The command stores a salted password hash and revokes old admin codes, passkeys and sessions for that origin.
5. Visit the hosted `/admin/` page and sign in with the admin username or email and password. Sessions expire after 30 minutes without a dashboard request or eight hours total. Sign out on shared devices.

## Manage the store

- **Products** lets you create a listing, update its price and description, or archive it. The URL slug stays fixed after creation. Use Preview for demo visibility and Approved for reviewed products ready for sale. Archived products disappear from the catalog while order history remains available.
- **Photos** accepts up to five JPEG, PNG or WebP files per product. Each file must be at most 4 MB and 20 megapixels. The server decodes and converts uploads to WebP. Choose a thumbnail to make it the cover. Removing an image detaches it from the listing when you save. The storage provider keeps the asset. Use only public product photography because uploaded assets can be accessed by URL.
- **Inventory** shows available units after reservations. Enter counts for XS through XXL. Zero disables the size and three or fewer triggers a warning. Refresh before editing if checkout activity is high. When an update conflicts, close the editor, refresh and reapply the changes.
- **Orders** shows the current checkout mode's orders in batches of 50. Search loaded records, inspect order details, add private notes and tracking numbers, then advance from New through Packing, Shipped and Delivered. Paid orders require tracking before shipping. Enter the carrier and tracking number manually. Purchase labels separately.
- **Audit history** is in the database's adminLog collection. Protect access to order records and backups, and define retention periods before launch.

## Customers and publishing

- **Customers** lets you create accounts with an email, optional username and password; search by name, email or username; edit the display name; suspend access; restore accounts; and delete accounts. Saving revokes that customer's sessions. Customer signup never grants owner privileges.
- **My account** at `/account/` supports email-or-username and password sign-in, signup, password changes, email-link resets and a history of the last 50 orders placed while signed in. Email verification and password resets use single-use links. Guest orders stay separate and are accessible with an emailed link from `/track/`.
- **Images** lists uploads, with usage counts. Upload photos here for reuse in product galleries and blog covers. Bundled demo images are part of the source files. Removing a photo from a listing leaves the media file available for reuse. Only upload photos you intend to make publicly accessible.
- **Categories** controls collection names, URLs, introductions, display order and visibility. Create the category before assigning products. Draft categories hide their products. Existing URLs stay fixed. The footer and mobile menu list published categories. The homepage uses the first four populated categories in display order.
- **Blog** controls buying guides at `/blog/`. Enter plain text with blank lines between paragraphs, a cover photo and a related category. **FAQs** uses the same draft and publishing flow at `/faq/`. Target keywords are planning notes. The title and body are customer-facing. Use the US keyword workbook as a guide and check each product claim against the catalog.
- Changes are visible on the next page load in the database-backed storefront. Static exports use bundled samples only. Keep the database private and use the same HTTPS origin for the app and admin sign-in.

## Payments and launch checks

Register these signed checkout events for `/api/webhook/` on the correct environment. Include the trailing slash.

- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.expired`
- `checkout.session.async_payment_failed`
- `refund.created`
- `refund.updated`

The app reserves stock in a transaction before starting checkout. Checkout sessions last about 31 minutes. Closing or cancelling a checkout may leave the inventory reserved until the expiration notification arrives. A verified payment permits fulfillment. The dashboard cannot mark orders paid. Check orders marked **review** against the payment provider before adjusting inventory. A network interruption can leave an uncertain reservation pending. Monitor webhook delivery and retry failed notifications.

Use test credentials first. Verify real photo uploads, password sign-in, checkout, taxes, expiry, webhooks and reset email on staging. Review prices, inventory, privacy and shipping terms. Set edge rate limits on checkout and sign-in. The application also limits attempts per minute, using the platform client address on Vercel and a shared limit on other hosts. Keep the lockfile current and back up the database before launch.

## Local checks

Run `npm run test:admin` while the local demo is running. It uses a sample listing and test order, and runs inventory and signed webhook checks in a randomly named disposable local database. It never needs payment keys. The storefront smoke test is described in [README.md](README.md). Run `npm run test:account` for account validation and `npm run test:phases` only on an isolated local demo. The latter temporarily edits settings and creates sample transactions.

## Store operations

See the [Phase 4 guide](PHASE4.md) for photo moderation, bundles, subscriber confirmation, reminders, gift cards and points.

There are two access levels, Admin and Customer. The owner controls the store. No customer form can create another administrator.

- **Products and Inventory** control the base SKU, barcode, cost, sale price, fabric, GSM, fit, care, size chart, search title, description, photo descriptions and additional colors. Supply a photo for each color and enter the stock per size. Enter actual garment measurements with units and column headings. The sample size chart is only for preview.
- **Store** controls the wordmark image, site icon, announcement, featured products, hero images and additional slides. Upload images in Images first. Set a support address and low-stock alert threshold.
- **Delivery** controls flat US standard and express rates, the free shipping threshold, delivery estimates, tax calculation and policy text. Enter your approved policies before launch. Zero for the express rate disables express service. Free shipping eligibility uses the discounted subtotal.
- **Promotions** supports one active percentage offer with a code or automatic application, minimum spend and optional last day in UTC. Zero percent disables it. The server recomputes the final amount.
- **Orders** includes print actions, customer requests, partial and full refunds, tracking and order updates. Cancel and refund returns unshipped live inventory once. A standalone refund leaves stock alone. Check condition, then update inventory for accepted returns. For exchanges arrange replacement shipment and adjust the two stock counts. Review or approve requests separately from refunding a payment. A pending refund blocks a second payment action. Check uncertain outcomes with the payment provider before intervening.
- **Reports** shows sales and refunds by checkout mode, approximate merchandise profit from recorded costs, customer purchases and inventory alerts. For bulk updates export the CSV, change quantities and repeat each style's price on all its rows. Keep identifiers and revision numbers intact. Import saves one changed product at a time. Re-export if interrupted.
- **Inbox** contains support requests and outgoing order email status. Reply in your mailbox and mark an inquiry resolved. **Activity** shows configuration checks, sign-ins, active sessions, changes, stock movements and backup status. Revoke other sessions there.

## Search and measurement

Use **Landing pages** to edit or hide pages targeting men's and women's fleece hoodies, men's fleece shorts and tracksuits, oversized fleece hoodies, cargo fleece sweatpants and wide leg fleece sweatpants. These pages require matching products. Use **Categories** to edit the primary pages, including matching sweat sets at `/sets/`. **Blog** includes the comparison and care guides. Use **SEO** to configure the homepage title and description, redirects between collection slugs, Search Console token and GA4 measurement ID. Check the live domain before submitting the sitemap and merchant feed. Check feed variant identifiers, product attributes, pricing and US shipping information against verified inventory. Product structured data is enabled in Stripe mode. Analytics requires a visitor opt-in. Test view, add-to-cart, checkout and purchase events in your analytics property.

## Mail, backups and monitoring

Configure `RESEND_API_KEY`, a verified `EMAIL_FROM` sender and a private `ALERT_EMAIL`. The Store contact address is public. In local demo mode order notifications are previews. For your own local test account run `npm run mail:local -- address@example.com verify`, replacing verify with reset or track as needed. Never share the printed link.

The Vercel schedule calls `/api/maintenance/` daily. Configure a random `CRON_SECRET` of at least 24 characters, a private HTTPS `BACKUP_URL` directory accepting PUT with `BACKUP_TOKEN` bearer authorization, and a base64 `BACKUP_KEY` representing 32 random bytes. Keep a separate secure copy of the key. Missing credentials disable successful snapshots. Review the Activity log and hosting errors. Monitor missed jobs independently.

The encrypted archive contains production orders, customers, product records, content, settings, support tickets, production product reviews including approved and pending photos, shopper preferences, subscription records, gift cards, point wallets, image references and audit entries. It excludes admin password hashes, session credentials, demo orders and catalog image bytes. Back up hosted images separately. Use managed database snapshots as the primary recovery method, especially above the 32 MiB logical export limit. Test recovery by setting `RESTORE_URI` to a separate database server and running `node scripts/restore.mjs downloaded.bin fts_restore_check` with the backup key in the environment. The target must be empty. Recreate the admin account after restoring.
