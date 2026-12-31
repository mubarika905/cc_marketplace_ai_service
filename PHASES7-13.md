# FitTrackSuite owner guide · Phases 7–13

Use the full Next.js application for owner tools, uploads, chat, scheduling and order requests. The static preview shows sample pages only. Phase 5 is deferred. The two access levels remain owner and customer.

## 7 · Workspace

Use the menu button to collapse the sidebar or open mobile navigation. **Find records** searches across products, inventory, orders, customers, content, quotes and chat. Search multiple words, sort by newest, name or amount, pick a status or date range and select a page size. Dates only match dated records. The server filters records before returning pages, but builds a combined list in memory. The original individual editors still use their own lists and filters. Use **Orders** to open or change an order.

**Find records → Customers** includes private notes, email verification, previous shipping addresses on orders, wishlist, rewards and spending. Export applies to the current page. Revoke sessions to force sign-in again. Use **Customers** to edit names or suspend/reactivate a customer. Profile anonymization requires a typed email and keeps transaction records. It does not erase every copy of personal information, including historical orders, support messages, artwork, logs or backups. Handle full privacy requests separately.

**Notifications** shows a store-wide feed with read state and category preferences. Refresh the dashboard to check for new activity. This feed is based on record timestamps rather than a complete event log. Chat polls while open.

## 8 · Calendar and media

Create a disabled product or draft article first. In **Calendar**, save UTC dates before enabling the listing or publishing the article. The start is inclusive and the end exclusive. Empty dates remove limits. Product approval is still required in live checkout mode. Set the sale price in Products, then its window in Calendar. The store evaluates visibility when pages load. There is no separate publish job or delivery guarantee for already open browser tabs.

**Media cleanup** lists library usage across product records, content and settings. Image size, dimensions and exact WebP duplicates are measured for new uploads. Older assets may show unknown values. Use the unused filter, verify usage and move selected assets to recoverable trash. Restore from Trash. Refresh the owner dashboard to reload image pickers. This does not delete provider files or free hosting space. Set the public product alt text in the product editor.

## 9 · Store pages

Manage About, Shipping, Returns and Privacy in **Store pages**. Save drafts, reload versions, preview copy and publish. The date is a displayed effective date. Delivery settings control fees, estimates and return windows. Default copy is a starting draft. Confirm delivery dates, return conditions, privacy disclosures, retention and support details before taking live orders. No unverified founding history was added.

## 10–11 · Wholesale and custom orders

- **Wholesale** controls inquiry availability, minimum pieces, eligible product slugs, methods and price guidance. Blank eligibility includes the full published catalog. Tiers and decoration fees are guidance. The owner sets the binding USD total manually, including any applicable shipping and tax.
- Use **Images** and **Designer** to assign mockups and set the printable area for each product. Use correctly framed images for each view. Unconfigured alternate faces show a labeled placement guide. A design uses one shared logo with per-view text and positioning. Browser drafts are device-local. Download a preview for each face you need.
- A customer submits a request on /bulk-order/ or a product designer. The customer must bookmark their private link. Keep it confidential. This version does not email links automatically. Logo and proof images are decoded and converted to private WebP copies in MongoDB. They are not original production vector files. Arrange original production artwork separately.
- **Quotations** lists wholesale and custom requests. Filter stages, review the size breakdown, download a logo, add internal notes and write the customer reply. Set a total and expiration, then choose Quoted. The customer refreshes their private page to review, print to PDF, approve or request a revision.
- After approval verify payment independently. **Payment recorded** is a manual confirmation. This queue does not charge Stripe or reserve ordinary retail stock. Track these orders separately from retail revenue and inventory. Upload a private proof for custom work. Customer proof approval unlocks production. Advance through quality check, tracking, shipment and delivery.

## 12 · Shopping and chat

In **Shopping**, choose comparison columns, chat availability, support hours and quick replies. Choose up to four garments for /compare/. Comparison quick-add uses the displayed base color. Use the product page for other variants.

Enter verified upper body-measurement limits in inches for the size finder, one row per size, in the order `slug,size,chest,waist,hip,inseam,height`. Use zero for unused dimensions. A product slug overrides category rules. Choose sizes carried by the product and supply consistent dimensions. The relaxed option adds one inch of ease to torso measurements. No recommendation is made without usable data. This is a fit suggestion only.

**Chat** handles guest and account conversations, references, attachments, replies, blocking and resolution. Availability is owner-set. The open widget polls every six seconds. Guest history uses a private browser cookie. Customer messages and artwork require access control, retention rules and backups before launch.

## 13 · Verification

Run `npm run test:modules`, `npm run test:storefront`, `npm run build` and `npm run build:preview`. Run `npm run test:portal` only against a disposable local demo on port 3200. Integration tests mutate settings, create test records and issue one-time owner credentials. Use the isolated test database. Do not run them against the live store.

Production service credentials, cloud image delivery, mail, real payments and field performance require separate staging verification.
