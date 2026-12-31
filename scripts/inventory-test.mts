import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Stripe from "stripe";
const config = JSON.parse(readFileSync(".local/runtime.json", "utf8"));
assert.equal(config.LOCAL_STORE, "1");
assert.equal(new URL(config.MONGODB_URI).hostname, "127.0.0.1");
// This test creates and drops its own disposable database, outside the store role.
const qaUri = new URL(
  "mongodb://localuser@127.0.0.1:27319/?authSource=admin&replicaSet=testset",
);
qaUri.password = readFileSync(".local/password", "utf8");
const name = "fts_qa_" + randomUUID().replaceAll("-", "");
const secret = randomUUID();
Object.assign(process.env, {
  MONGODB_URI: qaUri.href,
  MONGODB_DB: name,
  SITE_URL: "http://localhost:3200",
  CHECKOUT_MODE: "stripe",
  SITES_PREVIEW: "0",
  STRIPE_SECRET_KEY: "sk_test_offline",
  STRIPE_WEBHOOK_SECRET: secret,
});
const { reserve, release, Unavailable } = await import("../lib/inventory");
const { database } = await import("../lib/server");
const { POST: webhook } = await import("../app/api/webhook/route");
const { saveOrder } = await import("../lib/admin/operations");
const db = database();
assert.equal(db.databaseName, name);
const products = db.collection("products");
const orders = db.collection("orders");
const item = {
  name: "Test",
  slug: "test",
  qty: 1,
  color: "Green",
  size: "M",
  cents: 7250,
};
const order = { items: [item], createdAt: new Date(), total: 7250 };
const stock = async () =>
  (await products.findOne({ slug: item.slug }))?.stock.M;
try {
  await products.insertOne({
    ...item,
    active: true,
    approved: true,
    stock: { M: 1 },
    price: 72.5,
  });
  await orders.createIndex({ createdAt: -1 });
  await assert.rejects(
    reserve({ ...order, items: [{ ...item, cents: 7100 }] }),
    Unavailable,
  );
  await assert.rejects(
    reserve({ ...order, items: [item, { ...item, size: "XL" }] }),
    Unavailable,
  );
  assert.equal(await stock(), 1);
  assert.equal(await orders.countDocuments(), 0);
  const results = await Promise.allSettled([reserve(order), reserve(order)]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const failed = results.find((x) => x.status === "rejected");
  assert.ok(failed?.reason instanceof Unavailable);
  const id = results.find((x) => x.status === "fulfilled")!.value;
  assert.equal(await stock(), 0);
  console.log(
    "Passed stale price, multi-item rollback, and final unit contention.",
  );
  const sign = async (
    type: string,
    id: string,
    subtotal = 7250,
    valid = true,
  ) => {
    const payload = JSON.stringify({
      type,
      data: {
        object: {
          id: "cs_test_local",
          metadata: { order: id },
          payment_status: "paid",
          amount_subtotal: subtotal,
          amount_total: subtotal,
          currency: "usd",
        },
      },
    });
    const header = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: valid ? secret : "invalid",
    });
    const res = await webhook(
      new Request("http://localhost:3200/api/webhook/", {
        method: "POST",
        body: payload,
        headers: { "stripe-signature": header },
      }),
    );
    return res.status;
  };
  const expired = "checkout.session.expired";
  assert.equal(await sign(expired, id.toString(), 7250, false), 400);
  assert.equal(await stock(), 0);
  assert.equal(await sign(expired, id.toString()), 200);
  assert.equal(await sign(expired, id.toString()), 200);
  assert.equal(await stock(), 1);
  const second = await reserve(order);
  const update = {
    id: second.toString(),
    revision: 0,
    tracking: "",
    note: "",
    fulfillment: "Packing",
  };
  await assert.rejects(saveOrder(update), /Only paid/);
  const complete = "checkout.session.completed";
  assert.equal(await sign(complete, second.toString(), 6000), 409);
  assert.equal(await sign(complete, second.toString()), 200);
  assert.equal(await sign(complete, second.toString()), 200);
  await release(second, "cs_test_local");
  assert.equal(await stock(), 0);
  await saveOrder(update);
  await assert.rejects(
    saveOrder({ ...update, revision: 1, fulfillment: "Shipped" }),
    /tracking/,
  );
  await saveOrder({
    ...update,
    revision: 1,
    fulfillment: "Shipped",
    tracking: "TEST",
  });
  assert.equal((await orders.findOne({ _id: second }))?.fulfillment, "Shipped");
  console.log(
    "Passed signed webhook, replay, expiry, payment and fulfillment checks.",
  );
  const variant = { ...item, tone: "sky", color: "Blue", cents: 5000 };
  await products.updateOne(
    { slug: "test" },
    {
      $set: {
        sale: 50,
        tones: [{ id: "sky", color: "Blue", stock: { M: 1 } }],
      },
    },
  );
  const reserveBlue = () =>
    reserve({ ...order, items: [variant], total: 5000 });
  const blue = await reserveBlue();
  await assert.rejects(reserveBlue(), Unavailable);
  await release(blue);
  const paid = await reserveBlue();
  await orders.updateOne(
    { _id: paid },
    {
      $set: {
        revision: 1,
        status: "paid",
        reserved: false,
        refundPending: 5000,
        pendingCancel: true,
      },
    },
  );
  const { settleRefund } = await import("../lib/admin/manage");
  await settleRefund(paid, "test-refund", true, 1);
  await settleRefund(paid, "test-refund", true, 1);
  assert.equal((await products.findOne({ slug: "test" }))?.tones[0].stock.M, 1);
  assert.equal((await orders.findOne({ _id: paid }))?.refunded, 5000);
  assert.equal(await stock(), 0);
  console.log(
    "Color stock reservation, release and one-time refund restock passed.",
  );
  const { backup } = await import("../lib/backup");
  const { randomBytes, createDecipheriv } = await import("node:crypto");
  const { gunzipSync } = await import("node:zlib");
  const key = randomBytes(32);
  process.env.BACKUP_KEY = key.toString("base64");
  process.env.BACKUP_URL = "https://storage.invalid";
  process.env.BACKUP_TOKEN = "fake";
  const original = globalThis.fetch;
  let uploaded = false;
  try {
    globalThis.fetch = async (_, init) => {
      const bytes = Buffer.from(init?.body as Uint8Array);
      const d = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      d.setAuthTag(bytes.subarray(-16));
      const decoded = JSON.parse(
        gunzipSync(
          Buffer.concat([d.update(bytes.subarray(12, -16)), d.final()]),
        ).toString(),
      );
      assert.equal(decoded.products[0].slug, "test");
      assert.ok(!decoded.adminTokens);
      uploaded = true;
      return new Response(null, { status: 200 });
    };
    await backup();
    assert.ok(uploaded);
  } finally {
    globalThis.fetch = original;
  }
  console.log("Encrypted snapshot round trip passed.");
} finally {
  await db.dropDatabase();
  await db.client.close();
}
