import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { MongoClient } from "mongodb";
const env = JSON.parse(readFileSync(".local/runtime.json", "utf8"));
const root = "http://localhost:3200";
assert.equal(env.SITE_URL, root);
assert.equal(env.MONGODB_DB, "fts_local");
assert.equal(new URL(env.MONGODB_URI).hostname, "127.0.0.1");
assert.equal(env.LOCAL_STORE, "1");
const dbClient = new MongoClient(env.MONGODB_URI);
const db = dbClient.db(env.MONGODB_DB);
const slug = "qa-" + crypto.randomUUID();
let cookie = "",
  createdImage,
  createdOrder;
async function call(action, values = {}, expected = 200, origin = root) {
  const file = Buffer.isBuffer(action);
  const r = await fetch(root + "/api/admin/", {
    method: "POST",
    headers: {
      "x-fts-admin": "1",
      origin,
      cookie,
      "content-type": file ? "application/octet-stream" : "application/json",
    },
    body: file ? action : JSON.stringify({ action, ...values }),
  });
  const result = await r.json();
  assert.equal(
    r.status,
    expected,
    (file ? "upload" : action) + " " + (result.error || r.status),
  );
  assert.match(r.headers.get("cache-control"), /no-store/);
  if (action === "code" && r.ok) {
    const h = r.headers.get("set-cookie");
    assert.ok(h.includes("HttpOnly") && /samesite=strict/i.test(h));
    cookie = h.split(";")[0];
  }
  if (action === "beginEnroll" && r.ok)
    cookie += "; " + r.headers.get("set-cookie").split(";")[0];
  return result;
}

assert.equal(env.CHECKOUT_MODE, "demo");
const email = slug + "@example.com";
async function submit(route, body, expected = 200) {
  const r = await fetch(root + "/api/" + route + "/", {
    method: "POST",
    headers: { origin: root, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal(
    r.status,
    expected,
    route + " " + body.action + " status " + r.status,
  );
  return r.json().catch(() => ({}));
}
let original, revision;
try {
  const code = execFileSync(
    process.execPath,
    ["scripts/admin.mjs", "--local"],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\s+/)
    .pop();
  await call("code", { code });

  const start = await call("load");
  assert.ok(
    start.local && start.demo && start.overview.sessions.some((s) => s.current),
  );
  const before = start.config;
  original = await db.collection("settings").findOne({ _id: "store" });
  const config = {
    ...before,
    shippingFee: 5,
    freeOver: 85,
    expressFee: 10,
    coupon: "COZY",
    percent: 10,
    minimum: 20,
    automatic: false,
    ends: "",
    redirects: "old-hoodies hoodies",
    email: "",
    verification: "demo123",
  };
  await call(
    "settings",
    { config: { ...config, redirects: "bad https://example.com" } },
    400,
  );
  await call("settings", { config });
  revision = before.revision + 1;
  await call("settings", { config }, 409);
  const hero = (await call("load")).config;
  assert.equal(hero.percent, 10);
  for (const path of ["/old-hoodies/", "/fleece-hoodies/"]) {
    const res = await fetch(root + path, { redirect: "manual" });
    assert.equal(res.status, 308);
  }
  for (const path of [
    "/mens-fleece-hoodies/",
    "/womens-fleece-hoodies/",
    "/oversized-fleece-hoodies/",
    "/wide-leg-fleece-sweatpants/",
    "/blog/joggers-vs-sweatpants/",
    "/blog/french-terry-vs-fleece/",
    "/blog/how-to-wash-fleece/",
    "/track/",
    "/help/shipping/",
    "/help/contact/",
    "/help/terms/",
    "/help/privacy/",
    "/help/returns/",
  ]) {
    const res = await fetch(root + path);
    assert.equal(res.status, 200, path);
  }
  console.log(
    "Store settings, protected redirects, SEO destinations and service pages passed",
  );
  createdImage = (await call(readFileSync("public/item-2.webp"))).url;
  const product = {
    ...start.products[0],
    name: "QA Fleece",
    slug,
    sku: "QA" + slug.slice(-8),
    cost: 15,
    price: 55,
    sale: 40,
    active: true,
    approved: false,
    gallery: [createdImage],
    chart: "M | 41 in",
    metaTitle: "Custom test title",
    tones: [
      {
        id: "navy",
        color: "QA Navy",
        hex: "#000044",
        gallery: [createdImage],
        stock: { XS: 0, S: 1, M: 2, L: 0, XL: 0, XXL: 0 },
      },
    ],
  };
  await call("create", { product });
  const page = await (await fetch(root + "/products/" + slug + "/")).text();
  assert.ok(
    page.includes("Custom test title") &&
      page.includes("QA Navy") &&
      page.includes("BreadcrumbList"),
  );
  assert.ok(!page.includes('"cost":15') && !page.includes("COZY"));
  const feed = await (await fetch(root + "/feed.xml/")).text();
  assert.ok(
    feed.includes(product.sku.toUpperCase() + "-NAVY-M") &&
      feed.includes("<g:sale_price>40.00 USD"),
  );
  const cart = [{ slug, tone: "navy", size: "M", qty: 2 }],
    bag = { cart, coupon: "COZY", express: true };
  await submit("checkout", { cart: [{ ...cart[0], qty: 3 }] }, 400);
  await submit("checkout", { cart, coupon: "wrong" }, 422);
  await submit("checkout", { ...bag, expectedTotal: 8000 }, 409);
  assert.deepEqual(await submit("checkout", { ...bag, quote: true }), {
    shipping: 1000,
    due: 8200,
    discount: 800,
    matched: true,
  });
  const result = await submit("checkout", {
    ...bag,
    email,
    expectedTotal: 8200,
  });
  const order = await db
    .collection("demoOrders")
    .findOne({ code: result.code });
  createdOrder = order._id;
  assert.equal(order.costTotal, 3000);
  assert.equal(order.items[0].color, "QA Navy");
  console.log(
    "Variant, image, merchant feed, stock, discount, shipping and cost checks passed",
  );
  await submit("service", { action: "track", code: order.code, email });
  const link = execFileSync(
    process.execPath,
    ["scripts/local-mail.mjs", email, "track"],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .pop();
  const token = new URL(link).hash.split("=")[1];
  const opened = await submit("service", { action: "open", token });
  assert.equal(opened.order.code, order.code);
  await submit("service", { action: "open", token }, 401);
  const request = {
    action: "request",
    code: order.code,
    kind: "Exchange",
    reason: "Change size",
  };
  await submit("service", request, 401);
  await submit("service", { ...request, access: opened.access });
  await submit("service", { ...request, access: opened.access }, 409);
  const id = String(order._id);
  await call("resolve", { id, revision: 1, status: "Approved" });
  await call("refund", { id, revision: 2, amount: 9000 }, 400);
  await call("refund", { id, revision: 2, amount: 2000 });
  await call("refund", { id, revision: 2, amount: 2000 }, 409);
  await call("cancel", { id, revision: 4 });
  const canceled = (await call("load")).orders.find((o) => o.id === id);
  assert.equal(canceled.refunded, 8200);
  assert.equal(canceled.status, "Cancelled");
  await submit("service", {
    action: "contact",
    email,
    name: "QA customer",
    message: "Support request",
  });
  const ticket = (await call("load")).overview.support.find(
    (x) => x.email === email,
  );
  await call("closeTicket", { id: ticket._id });
  assert.equal(
    (await call("load")).overview.support.find((x) => x.email === email).closed,
    true,
  );
  console.log(
    "Single-use tracking link, request review, refunds, cancellation and inbox passed",
  );
  await call("signOut");
} finally {
  if (revision) {
    const c = db.collection("settings");
    if (original) await c.replaceOne({ _id: "store", revision }, original);
    else await c.deleteOne({ _id: "store", revision });
  }
  await db.collection("support").deleteMany({ email });
  await db.collection("products").deleteOne({ slug });
  await db.collection("messages").deleteMany({ to: email });
  if (createdOrder) {
    await db.collection("demoOrders").deleteOne({ _id: createdOrder });
    await db.collection("emailCodes").deleteMany({ id: createdOrder });
  }
  if (createdImage)
    await db.collection("adminImages").deleteOne({ url: createdImage });
  await dbClient.close();
}
