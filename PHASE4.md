# FitTrackSuite · Sales and customer features

## Admin controls

| Open | What you can manage |
| --- | --- |
| Inbox | Read purchase reviews and fit ratings. Inspect photos before using Publish. Hide a review to remove the rating and public photo. |
| Community | Toggle reviews, photo submissions, newsletter signup, reminders and restock alerts. See confirmed subscribers and pending restock requests. |
| Bundles | Select two products, add a pair to the draft and save settings. Set the pair discount to zero for a recommendation. Choose a minimum total item count and quantity discount. Toggle recommendations and recent items. |
| Rewards | Issue a gift card in USD and copy its private code immediately. Review balances, pause or reactivate cards, inspect point totals and set the earning rate. |
| Promotions | Manage the existing campaign. The store applies whichever single offer saves the most across the coupon, automatic campaign, eligible pairs and quantity rule. |
| Products and Inventory | Set accurate names, SKUs, product descriptions, prices, color variants, fit and quantities. Search and filters use these details. |

### Customer experience

- A signed-in customer can review purchased styles from order history. Guest customers use the private link from Track an order. Each order allows one review per product. Photos are resized, re-encoded and stored privately in MongoDB until moderation. Approved images are public. Require customers to avoid uploading private details.
- Browser favorites merge into the account after sign-in. The recent list is local to the browser. Customers can clear it. Product recommendations use purchase history within the active store mode. Set up curated pairs before there is sales history.
- Search supports style, color, size and SKU. Collection filters cover category, gender, available size, color, stock and price. Review stock per size so unavailable colors are filtered correctly.
- Gift cards are issued by the admin. This release does not sell gift cards as separate products. The code is shown only at issuance. Only a digest and the final four characters are kept. Treat a code like cash.
- Points accrue on signed-in purchases after merchandise discounts and store credits. Earning starts at zero until configured. One hundred points give $1 in credit. A rate of 5 earns five points per eligible dollar. Credits leave at least $0.50 payable on merchandise and do not cover shipping or tax. Keep the remaining balance for the next purchase. Check the accounting and tax treatment before issuing live credit.
- Payment reservations hold inventory and credits together. Expiration releases them. A paid order accrues points once. Partial refunds reduce earned points proportionally. A full refund also restores redeemed points and card credit. Spending earned points before a return can create a negative balance that offsets future accrual. Demo and payment-mode balances are separate.

### Email and recovery

Newsletter signup requires email confirmation. Export only active subscribers, include each subscriber’s own opt-out URL and refresh the export before a mailing. No campaign is sent by the export. Use a verified customer account for bag reminders and one-time restock emails. The shopper must opt in. A saved bag can be restored from Account. Stock alerts target the exact product, color and size.

Configure email delivery and the scheduled maintenance endpoint in [the owner guide](ADMIN.md). The daily job processes eligible reminders after the configured waiting period. A 24-hour wait may take up to another day depending on schedule and queue length. The job skips purchased bags and older carts. Configure backups separately. In a local demo, messages stay in preview. For your own local newsletter test use `npm run mail:local -- address@example.com confirm`. Do not share the link.

### Verification

Use a disposable local demo on port 3200. Run `npm run test:phase4` in another terminal. This test replaces the local owner invite, temporarily changes store settings and creates demo records. The credit and email tests also use a disposable test database. Production Stripe, external mail, cloud storage, cron delivery and live customer transactions require separate staging checks.
