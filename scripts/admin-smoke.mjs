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
try {
  const login = await fetch(root + "/admin/");
  assert.equal(login.status, 200);
  assert.equal(login.headers.get("x-frame-options"), "DENY");
  assert.match(await login.text(), /One-time owner code/);
  await call("load", {}, 401);
  await call("code", { code: "x".repeat(43) }, 401);
  await call("edit", {}, 401);
  await call("order", {}, 401);
  await call("beginEnroll", {}, 401);
  await call(Buffer.from("photo"), {}, 401);
  await call("load", {}, 403, "https://invalid.example");
  console.log("Access control, origin and framing checks passed");
  const code = execFileSync(
    process.execPath,
    ["scripts/admin.mjs", "--local"],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\s+/)
    .pop();
  await call("code", { code });
  await call("code", { code }, 401);
  await call("load", {}, 403, "https://invalid.example");
  const data = await call("load");
  assert.ok(data.local && data.demo && data.canEnroll);
  const options = await call("beginEnroll");
  assert.equal(options.authenticatorSelection.userVerification, "required");
  await call("enroll", { response: {} }, 401);
  console.log("Session, code replay and passkey enrollment checks passed");
  await call(Buffer.from("fake photo"), {}, 400);
  createdImage = (await call(readFileSync("public/item-2.webp"))).url;
  assert.equal(
    (await fetch(root + createdImage)).headers.get("content-type"),
    "image/webp",
  );
  const product = {
    ...data.products[0],
    active: true,
    approved: false,
    name: "QA fleece",
    slug,
    price: 56.75,
    gallery: [createdImage],
  };
  await call(
    "create",
    { product: { ...product, gallery: ["https://invalid.example/photo"] } },
    400,
  );
  await call(
    "create",
    { product: { ...product, stock: { ...product.stock, M: -1 } } },
    400,
  );
  await call("create", { product });
  const p = (await call("load")).products.find((p) => p.slug === slug);
  const edited = { ...p, price: 75.25, stock: { ...p.stock, M: 1 } };
  await call("edit", { product: edited });
  await call("edit", { product: p }, 409);
  console.log(
    "Photo validation, pricing, inventory and stale edit checks passed",
  );
  async function checkout(qty) {
    return fetch(root + "/api/checkout/", {
      method: "POST",
      headers: { "content-type": "application/json", origin: root },
      body: JSON.stringify({ cart: [{ slug, size: "M", qty, price: 1 }] }),
    });
  }
  assert.equal((await checkout(2)).status, 400);
  const response = await checkout(1);
  assert.equal(response.status, 200);
  createdOrder = (await response.json()).code;
  const order = (await call("load")).orders.find(
    (o) => o.code === createdOrder,
  );
  assert.equal(order.total, 7525);
  const update = {
    ...order,
    tracking: "sample",
    note: "QA",
    status: "paid",
    fulfillment: "Packing",
  };
  await call("order", { order: { ...update, fulfillment: "Delivered" } }, 400);
  await call("order", { order: update });
  await call("order", { order: update }, 409);
  const saved = (await call("load")).orders.find(
    (o) => o.code === createdOrder,
  );
  assert.equal(saved.fulfillment, "Packing");
  assert.equal(saved.status, "demo");
  await call("edit", {
    product: { ...edited, revision: p.revision + 1, active: false },
  });
  assert.equal((await checkout(1)).status, 400);
  console.log("Order, pricing, stock limit and archive checks passed");
  await call("signOut");
  await call("load", {}, 401);
  console.log("Session revocation passed");
} finally {
  await db.collection("products").deleteOne({ slug });
  if (createdImage)
    await db.collection("adminImages").deleteOne({ url: createdImage });
  if (createdOrder)
    await db.collection("demoOrders").deleteOne({ code: createdOrder });
  await dbClient.close();
}
