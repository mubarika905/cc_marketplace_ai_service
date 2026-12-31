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

let guest = "",
  quoteId = "",
  thread = "",
  plan = "";
async function post(service, body, expected = 200, session = guest) {
  const r = await fetch(root + "/api/" + service + "/", {
    method: "POST",
    headers: {
      origin: root,
      "content-type": "application/json",
      cookie: session,
    },
    body: JSON.stringify(body),
  });
  if (r.headers.get("set-cookie"))
    guest = r.headers.get("set-cookie").split(";")[0];
  const reply = await r.json();
  assert.equal(
    r.status,
    expected,
    service + " " + JSON.stringify(reply).slice(0, 150),
  );
  return reply;
}
try {
  await call("desk", {}, 401);
  await call("quotes", {}, 401);
  await call("chat", {}, 401);
  const code = execFileSync(
    process.execPath,
    ["scripts/admin.mjs", "--local"],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\s+/)
    .pop();
  await call("code", { code });

  for (const path of [
    "about",
    "shipping-policy",
    "privacy-policy",
    "returns-exchanges",
    "wholesale",
    "wholesale/hoodies",
    "wholesale/shorts",
    "wholesale/shirts",
    "wholesale/sets",
    "wholesale/tracksuits",
    "wholesale/sweatpants",
    "size-guide",
    "compare",
    "bulk-order",
    "custom/mens-fleece-hoodie",
  ]) {
    const r = await fetch(root + "/" + path + "/");
    assert.equal(r.status, 200, path);
    await r.text();
  }
  const cfg=(await call("load")).config;
  await call("settings",{config:{...cfg,about:slug}});
  try {
    assert((await (await fetch(root+"/about/")).text()).includes(slug));
    assert((await call("desk",{op:"versions"})).some(v=>v.body.about===slug));
  } finally {
    await call("settings",{config:{...cfg,revision:cfg.revision+1}});
  }
  const search = await call("desk", {
    group: "Content",
    q: "fleece",
    size: 10,
  });
  assert.equal(search.items.length, 10);
  assert(search.total > 10);
  await call("desk", { op: "media" });
  await call("desk", { group: "Notifications" });
  const calendar = await call("desk", { op: "calendar" });
  const entry = calendar.find((x) => x.id === "blog/bulk-hoodies");
  if (!entry.plan) {
    plan = entry.id.split("/")[1];
    await call("desk", {
      op: "schedule",
      id: entry.id,
      plan: {
        from: "2099-01-01T00:00:00.000Z",
        until: "",
        saleFrom: "",
        saleUntil: "",
      },
    });
    assert.equal((await fetch(root + "/blog/bulk-hoodies/")).status, 404);
    await db.collection("journalPlans").deleteOne({ slug: plan });
    plan = "";
    assert.equal((await fetch(root + "/blog/bulk-hoodies/")).status, 200);
  }
  console.log(
    "Routes, server filters, media and scheduled article visibility passed",
  );
  const item = {
    slug: "mens-fleece-hoodie",
    quantity: 12,
    color: "black",
    sizes: "12 M",
  };
  const form = {
    name: "Test Buyer",
    email: slug + "@example.com",
    phone: "",
    company: "",
    address: "Demo USA",
    deadline: "",
    notes: "Test",
    items: [item],
    method: "Print",
  };
  await post("quotes", { ...form, art: "data:image/svg+xml;base64,QQ==" }, 400);
  const q = await post("quotes", form);
  quoteId = q.id;
  assert.ok(q.token);
  await post("quotes", { token: "f".repeat(48), op: "read" }, 404);
  let change = {
    id: q.id,
    revision: 1,
    status: "Quoted",
    reply: "quote",
    internal: "never share",
    tracking: "",
    total: 401,
    expires: "2099-02-01",
  };
  await call("quotes", { ...change, status: "Delivered" }, 400);
  await call("quotes", change);
  const read = await post("quotes", { token: q.token, op: "read" });
  assert.equal(read.internal, undefined);
  assert.equal(read.key, undefined);
  assert.equal(read.status, "Quoted");
  await post("quotes", { token: q.token, op: "approve", revision: 1 }, 409);
  await post("quotes", { token: q.token, op: "approve", revision: 2 });
  await call("quotes", { ...change, status: "Payment recorded", revision: 3 });
  const proof =
    "data:image/webp;base64," +
    readFileSync("public/small-1.webp").toString(
      "base64",
    );
  await call("quotes", { id: q.id, op: "proof", revision: 4, proof });
  assert.match(
    (await post("quotes", { token: q.token, op: "read" })).proof,
    /^data:image\/webp/,
  );
  await post("quotes", { token: q.token, op: "proof", revision: 5 });
  assert.equal(
    (await post("quotes", { token: q.token, op: "read" })).status,
    "Artwork approved",
  );
  console.log(
    "Quote validation, private responses, revision protection, acceptance and proof passed",
  );
  await post("chat", { body: slug, order: slug });
  const c = guest;
  const threads = await call("chat", { q: slug });
  thread = threads[0]._id;
  assert.equal((await post("chat", {}, 200, "")).rows.length, 0);
  await call("chat", { key: thread, body: "Welcome" });
  assert.equal((await post("chat", {}, 200, c)).rows.at(-1).body, "Welcome");
  await call("chat", { key: thread, status: "Blocked" });
  await post("chat", { body: "x" }, 403, c);
  console.log("Guest chat isolation, owner replies and blocking passed");
  await call("signOut");
} finally {
  if (plan) await db.collection("journalPlans").deleteOne({ slug: plan });
  if (quoteId)
    await db.collection("quotes").deleteOne({ id: quoteId, live: false });
  if (thread) {
    await db.collection("chatMessages").deleteMany({ key: thread });
    await db.collection("threads").deleteOne({ _id: thread });
  }
  await dbClient.close();
}
