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

let auth = "",
  owner,
  giftId,
  rev,
  old;
async function post(path, input, status = 200, session = auth) {
  const form = input instanceof FormData;
  const res = await fetch(root + "/api/" + path + "/", {
    method: "POST",
    headers: {
      origin: root,
      cookie: session,
      "x-fts-shop": "1",
      "x-fts-account": "1",
      "x-fts-review": "1",
      ...(form ? {} : { "content-type": "application/json" }),
    },
    body: form ? input : JSON.stringify(input),
  });
  if (path === "account" && res.headers.get("set-cookie"))
    auth = res.headers.get("set-cookie").split(";")[0];
  const data = await res.json().catch(() => ({}));
  assert.equal(
    res.status,
    status,
    path + " " + input.action + " " + (data.error || res.status),
  );
  return data;
}
const community = (action, data = {}, status = 200) =>
  post("community", { action, ...data }, status);
const mailToken = (kind) =>
  execFileSync(process.execPath, ["scripts/local-mail.mjs", email, kind], {
    encoding: "utf8",
  })
    .trim()
    .split("#" + kind + "=")
    .pop();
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

  old = await db.collection("settings").findOne({ _id: "store" });
  const [a, b] = start.products.filter(
    (p) => p.active && p.stock.M >= 3 && !p.sale,
  );
  const cfg = {
    ...start.config,
    bundles: [a.slug, b.slug, 20].join(","),
    quantityFrom: 3,
    quantityOff: 10,
    percent: 0,
    shippingFee: 0,
    pointsRate: 5,
    giftsOn: true,
    remindersOn: true,
    alertsOn: true,
    reviewsOn: true,
    photosOn: true,
    newsletterOn: true,
  };
  await call("settings", { config: cfg });
  rev = cfg.revision + 1;
  await post("community", { action: "wish", ids: [a.slug] }, 401, "");
  await post("account", {
    action: "signup",
    email,
    name: "Test customer",
    password: crypto.randomUUID(),
  });
  const customer = await db.collection("customers").findOne({ email });
  owner = customer._id;
  await post("account", { action: "verify", token: mailToken("verify") });
  await community("wish", { ids: [a.slug, a.slug] });
  assert.deepEqual((await community("profile")).saved, [a.slug]);
  await community("wish", { ids: [a.slug], remove: true });
  assert.deepEqual((await community("profile")).saved, []);
  await community("subscribe", { email });
  const confirm = mailToken("confirm");
  await community("confirm", { token: confirm });
  await community("confirm", { token: confirm }, 400);
  const sub = (await call("community")).people.find((p) => p.email === email);
  assert.ok(sub);
  await community("leave", { token: sub.unsubscribe.split("leave=")[1] });
  assert.equal(
    (await call("community")).people.some((p) => p.email === email),
    false,
  );
  console.log(
    "Verified account wishlist, access control, newsletter opt-in, replay prevention and unsubscribe",
  );
  const line = (slug) => ({ slug, size: "M", qty: 1 }),
    cart = [line(a.slug), line(b.slug)];
  await community("remind", { enabled: true, cart });
  assert.deepEqual((await community("restore")).cart, cart);
  await community("remind", { enabled: false });
  assert.equal((await community("restore")).cart.length, 0);
  const quoted = await post("checkout", { quote: true, cart });
  assert.equal(quoted.discount, Math.round((a.price + b.price) * 20));
  const qty = await post("checkout", {
    quote: true,
    cart: [{ ...line(a.slug), qty: 3 }],
  });
  assert.equal(qty.discount, Math.round(a.price * 30));
  const purchase = await post("checkout", { cart, expectedTotal: quoted.due });
  const profile = await community("profile", { slug: a.slug });
  assert.ok(profile.pairs.includes(b.slug));
  assert.equal(profile.points, Math.floor(quoted.due * 0.05));
  const form = new FormData();
  form.set("slug", a.slug);
  form.set("code", purchase.code);
  form.set("stars", "5");
  form.set("fit", "Small");
  form.set("text", "QA feedback on sizing");
  form.set(
    "photo",
    new Blob([readFileSync("public/item-2.webp")], { type: "image/webp" }),
    "sample.webp",
  );
  await post("service", form, 401, "");
  await post("service", form);
  await post("service", form, 409);
  const order = await db
    .collection("demoOrders")
    .findOne({ code: purchase.code });
  const review = (await call("load")).overview.reviews.find(
    (r) => r._id === String(order._id) + ":" + a.slug,
  );
  assert.equal(review.status, "pending");
  assert.ok(!review.bytes && review.photo);
  const photo = root + "/api/review-photo/" + review.photo + "/";
  assert.equal((await fetch(photo)).status, 404);
  assert.equal((await fetch(photo, { headers: { cookie } })).status, 200);
  await call("moderateReview", { id: review._id, status: "published" });
  assert.equal((await fetch(photo)).headers.get("content-type"), "image/webp");
  const html = await (await fetch(root + "/products/" + a.slug + "/")).text();
  assert.ok(
    html.includes("QA feedback on sizing") && html.includes(review.photo),
  );
  await call("moderateReview", { id: review._id, status: "hidden" });
  assert.equal((await fetch(photo)).status, 404);
  console.log(
    "Verified private review photos, publish/hide, purchase history, bundle and quantity pricing",
  );
  const { code: gift } = await call("issueGift", { amount: 500 });
  const card = (await call("community")).cards.find(
    (c) => c.last === gift.slice(-4),
  );
  assert.ok(!card.hash);
  giftId = card._id;
  const giftBag = { cart: [line(a.slug)], gift, usePoints: true };
  await call("toggleGift", { id: giftId, active: false });
  await post("checkout", { ...giftBag, quote: true }, 422);
  await call("toggleGift", { id: giftId, active: true });
  const billing = await post("checkout", { ...giftBag, quote: true });
  assert.equal(billing.giftUsed, 500);
  assert.equal(billing.pointsUsed, profile.points);
  const second = await post("checkout", {
    ...giftBag,
    expectedTotal: billing.due,
  });
  await post("checkout", { ...giftBag, quote: true }, 422);
  const paid = (await call("load")).orders.find((o) => o.code === second.code);
  await call("cancel", { id: paid.id, revision: paid.revision });
  assert.equal((await community("profile")).points, profile.points);
  assert.equal(
    (await call("community")).cards.find((c) => c._id === giftId).balance,
    500,
  );
  console.log(
    "Verified card pause, balances, points, double-spend prevention and refund reversal",
  );
  createdImage = (await call(readFileSync("public/item-2.webp"))).url;
  const product = {
    ...a,
    sku: slug,
    slug,
    stock: { ...a.stock, M: 0 },
    gallery: [createdImage],
  };
  await call("create", { product });
  await community("alert", { slug, tone: "", size: "M" });
  await community("alert", { slug, tone: "", size: "M" });
  assert.equal(await db.collection("restock").countDocuments({ owner }), 1);
  await community("alert", { slug, tone: "", size: "M", remove: true });
  assert.equal(await db.collection("restock").countDocuments({ owner }), 0);
  assert.equal((await fetch(root + "/api/maintenance/")).status, 401);
  console.log(
    "Verified reminder opt-in, restore, opt-out, restock queue and cron access",
  );
  await call("signOut");
} finally {
  if (rev) {
    const coll = db.collection("settings");
    if (old) await coll.replaceOne({ _id: "store", revision: rev }, old);
    else await coll.deleteOne({ _id: "store", revision: rev });
  }
  if (owner) {
    const docs = await db
      .collection("demoOrders")
      .find({ customerId: owner })
      .toArray();
    for (const doc of docs)
      await db
        .collection("demoProductReviews")
        .deleteMany({ _id: { $regex: "^" + doc._id + ":" } });
    for (const k of ["shoppers", "wallets", "restock", "customerSessions"])
      await db.collection(k).deleteMany({ owner });
    await db.collection("demoOrders").deleteMany({ customerId: owner });
    await db.collection("customers").deleteOne({ _id: owner });
  }
  if (giftId)
    await db
      .collection("giftCards")
      .deleteOne({ _id: new (await import("mongodb")).ObjectId(giftId) });
  if (createdImage)
    await db.collection("adminImages").deleteOne({ url: createdImage });
  await db.collection("products").deleteOne({ slug });
  await db.collection("subscribers").deleteMany({ email });
  await db.collection("messages").deleteMany({ to: email });
  await db.collection("emailCodes").deleteMany({ localTo: email });
  await dbClient.close();
}
