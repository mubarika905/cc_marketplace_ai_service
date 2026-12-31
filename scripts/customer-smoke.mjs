import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { randomBytes } from "node:crypto";
const env = JSON.parse(readFileSync(".local/runtime.json", "utf8"));
const origin = "http://localhost:3200";
assert.equal(new URL(env.MONGODB_URI).hostname, "127.0.0.1");
assert.equal(env.MONGODB_DB, "fts_local");
assert.equal(env.SITE_URL, origin);
const client = new MongoClient(env.MONGODB_URI),
  db = client.db(env.MONGODB_DB);
const slug = "test-" + randomBytes(8).toString("hex"),
  email = slug + "@example.com",
  password = randomBytes(20).toString("hex");
let admin = "",
  account = "";
async function send(
  path,
  body,
  expect = 200,
  token = path === "admin" ? admin : account,
) {
  const r = await fetch(origin + "/api/" + path + "/", {
    method: "POST",
    headers: {
      origin,
      cookie: token,
      "Content-Type": "application/json",
      ["X-FTS-" + path]: "1",
    },
    body: JSON.stringify(body),
  });
  assert.equal(
    r.status,
    expect,
    path + " " + body.action + " returned " + r.status,
  );
  const key = r.headers
    .getSetCookie()
    .find((c) => c.includes("Max-Age=") && !c.includes("Max-Age=0"));
  if (key) {
    if (path === "admin") admin = key.split(";")[0];
    else account = key.split(";")[0];
  }
  return r.json();
}
const load = () => send("admin", { action: "load" });
try {
  const code = execFileSync(
    process.execPath,
    ["scripts/admin.mjs", "--local"],
    { encoding: "utf8" },
  )
    .trim()
    .split(/\s+/)
    .pop();
  await send("admin", { action: "code", code });
  const customer = await send("account", {
    action: "signup",
    name: "Demo",
    email,
    password,
    role: "admin",
  });
  assert.equal(customer.code.length, 43);
  assert.equal(customer.orders.length, 0);
  await send("admin", { action: "load" }, 401, account);
  await send(
    "account",
    { action: "signup", name: "Demo", email, password },
    409,
  );
  await send("account", { action: "logout" });
  await send("account", { action: "me" }, 401);
  await send("account", { action: "login", email, password });
  const reset = await send("account", {
    action: "recover",
    email,
    password: password + "1",
    code: customer.code,
  });
  assert.notEqual(reset.code, customer.code);
  await send(
    "account",
    { action: "recover", email, password, code: customer.code },
    401,
  );
  await send("account", { action: "login", email, password }, 401);
  await send("account", {
    action: "change",
    current: password + "1",
    password,
  });
  const snapshot = await load();
  const u = snapshot.users.find((u) => u.email === email);
  assert.ok(u && !u.password && !u.recovery);
  const p = snapshot.products.find((p) => p.active && p.stock.M > 0);
  const result = await send("checkout", {
    cart: [{ slug: p.slug, size: "M", qty: 1 }],
    expectedTotal: Math.round(p.price * 100),
  });
  assert.equal(
    (await send("account", { action: "me" })).orders[0].code,
    result.code,
  );
  await send("admin", { action: "customer", member: { ...u, disabled: true } });
  await send("account", { action: "me" }, 401);
  await send("account", { action: "login", email, password }, 401);
  await send("admin", {
    action: "customer",
    member: { ...u, revision: u.revision + 1, disabled: false },
  });
  await send("account", { action: "login", email, password });
  console.log(
    "Verified signup, recovery, customer-only access, order ownership, suspension and reactivation",
  );
  for (const kind of ["category", "faq", "blog"]) {
    const entry = {
      kind,
      slug,
      title: "Test " + slug,
      body: "This entry is for isolated checks.",
      keyword: "test",
      image: "",
      related: "",
      revision: 0,
      published: false,
      rank: 32,
    };
    const path =
      kind === "faq"
        ? "/faq/"
        : kind === "blog"
          ? "/blog/" + slug + "/"
          : "/" + slug + "/";
    await send("admin", { action: "publish", create: true, entry });
    assert.ok(
      !(await (await fetch(origin + path)).text()).includes(entry.title),
    );
    await send("admin", {
      action: "publish",
      entry: { ...entry, revision: 1, published: true },
    });
    const page = await fetch(origin + path);
    assert.equal(page.status, 200);
    assert.ok((await page.text()).includes(entry.title), kind);
    await send(
      "admin",
      { action: "publish", entry: { ...entry, revision: 1, published: false } },
      409,
    );
  }
  console.log(
    "Verified drafts, publishing and stale revisions for categories, FAQs and blog posts",
  );
  await send("admin", { action: "signOut" });
} finally {
  const u = await db.collection("customers").findOne({ email });
  if (u) {
    await db.collection("demoOrders").deleteMany({ customerId: u._id });
    await db.collection("customerSessions").deleteMany({ owner: u._id });
    await db.collection("emailCodes").deleteMany({ id: u._id });
    await db.collection("messages").deleteMany({ to: email });
    await db.collection("customers").deleteOne({ _id: u._id });
  }
  await db.collection("content").deleteMany({ slug });
  await client.close();
}
