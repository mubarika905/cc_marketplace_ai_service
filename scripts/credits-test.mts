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

const { database, transaction } = await import("../lib/server");
const { deliverReminders } = await import("../lib/engage");
const { initial } = await import("../lib/commerce");
const { issueCard, hold, reverse, confirmed } = await import("../lib/credits");
const { ObjectId } = await import("mongodb");
const db = database();
assert.equal(db.databaseName, name);
const owner = new ObjectId(),
  email = "test@example.com";
Object.assign(process.env, {
  LOCAL_STORE: "1",
  LOCAL_MAIL_SECRET: randomUUID(),
  RESEND_API_KEY: "",
  EMAIL_FROM: "",
});
try {
  await db
    .collection("customers")
    .insertOne({ _id: owner, email, disabled: false, verified: true });
  const product = {
    slug: "style",
    name: "Test Hoodie",
    category: "hoodies",
    color: "Red",
    stock: { S: 0 },
    price: 35,
    gender: "Men",
    sizes: ["S"],
    description: "Demo",
    image: "/item-1.webp",
  };
  const cart = [{ slug: "style", size: "S", qty: 1 }];
  await db
    .collection("shoppers")
    .insertOne({
      owner,
      live: true,
      remind: true,
      updated: new Date(),
      due: new Date(0),
      cart,
      leave: randomUUID(),
    });
  await db
    .collection("restock")
    .insertOne({
      owner,
      live: true,
      slug: "style",
      tone: "",
      size: "S",
      next: new Date(0),
      leave: randomUUID(),
      createdAt: new Date(),
    });
  product.stock.S = 2;
  await Promise.all([
    deliverReminders(initial, [product]),
    deliverReminders(initial, [product]),
  ]);
  await deliverReminders(initial, [product]);
  assert.equal(
    await db.collection("messages").countDocuments({ state: "Preview" }),
    2,
  );
  assert.equal(await db.collection("restock").countDocuments(), 0);
  await db
    .collection("shoppers")
    .updateOne(
      { owner },
      { $set: { due: new Date(0), updated: new Date(), cart } },
    );
  const { insertedId } = await db
    .collection("orders")
    .insertOne({
      customerId: owner,
      createdAt: new Date(),
      earned: 50,
      total: 5000,
      status: "paid",
    });
  await deliverReminders(initial, [product]);
  assert.equal(await db.collection("messages").countDocuments(), 2);
  console.log(
    "Passed reminder delivery, duplicate suppression, exact restock and completed bag checks",
  );
  await confirmed(insertedId);
  await confirmed(insertedId);
  const wallet = async () =>
    (await db.collection("wallets").findOne({ owner }))?.points;
  assert.equal(await wallet(), 50);
  await issueCard(1000);
  const card = await db.collection("giftCards").findOne({});
  const spend = {
    customerId: owner,
    giftId: card!._id,
    giftUsed: 1000,
    pointsUsed: 50,
    total: 1000,
  };
  const results = await Promise.allSettled(
    [1, 2].map(() => transaction((session) => hold(spend, session))),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(await wallet(), 0);
  await transaction((session) => reverse(spend, session, true));
  assert.equal(await wallet(), 50);
  assert.equal((await db.collection("giftCards").findOne({}))?.balance, 1000);
  console.log(
    "Passed duplicate payment callback, concurrent credit reservation and expiry rollback",
  );
} finally {
  await db.dropDatabase();
  await db.client.close();
}
