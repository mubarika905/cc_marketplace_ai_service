import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { MongoClient, ObjectId } from "mongodb";
import { storeClient } from "../lib/mongo.mjs";

const env = JSON.parse(readFileSync(".local/runtime.json", "utf8"));
const origin = env.SITE_URL;
assert.match(origin, /^http:\/\/localhost:\d+$/);
assert.equal(env.LOCAL_STORE, "1");
assert.equal(env.CHECKOUT_MODE, "demo");
assert.equal(env.MONGODB_DB, "fts_local");
assert.equal(new URL(env.MONGODB_URI).hostname, "127.0.0.1");
const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 4000,
});
const db = client.db(env.MONGODB_DB);
const members = db.collection("customers"),
  sessions = db.collection("customerSessions");
const random = () => randomBytes(20).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const email = random() + "@example.com",
  password = random(),
  updated = random();
const guestId = new ObjectId(),
  otherId = new ObjectId();
let cookie = "";

async function call(
  action,
  input = {},
  status = 200,
  session = cookie,
  headers = {},
) {
  const res = await fetch(origin + "/api/account/", {
    method: "POST",
    headers: {
      origin,
      cookie: session,
      "content-type": "application/json",
      "x-fts-account": "1",
      ...headers,
    },
    body: JSON.stringify({ action, ...input }),
  });
  assert.equal(
    res.status,
    status,
    action + " returned " + res.status + ", expected " + status,
  );
  assert.match(res.headers.get("cache-control"), /no-store/);
  if (status === 429) assert.ok(res.headers.has("retry-after"));
  const set = res.headers.get("set-cookie");
  if (set) {
    assert.match(set, /HttpOnly/i);
    assert.match(set, /SameSite=Lax/i);
    assert.match(set, /Path=\//i);
    cookie = set.split(";")[0];
  }
  return res.json();
}

function mailToken(kind) {
  const out = execFileSync(
    process.execPath,
    ["scripts/local-mail.mjs", email, kind],
    { encoding: "utf8" },
  );
  const link = new URL(out.trim().split(/\s+/).pop());
  assert.equal(link.origin, origin);
  const token = new URLSearchParams(link.hash.slice(1)).get(kind);
  assert.equal(token?.length, 43);
  return token;
}

try {
  // Parse example settings offline. No external server is contacted.
  const remote = "mongodb+srv://example:example@cluster.example.com/";
  await storeClient(remote).close();
  for (const uri of [
    remote + "?tls=false",
    remote + "?tlsInsecure=true",
    remote + "?tlsAllowInvalidHostnames=true",
    remote + "?tlsAllowInvalidCertificates=true",
    "mongodb://example:example@db.example.com/",
    "mongodb+srv://db.example.com/",
  ])
    assert.throws(() => storeClient(uri), /verified TLS/);
  const roles = (await db.command({ connectionStatus: 1 })).authInfo
    .authenticatedUserRoles;
  assert.deepEqual(roles, [{ role: "readWrite", db: "fts_local" }]);
  const page = await fetch(origin + "/account/");
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("x-frame-options"), "DENY");
  assert.equal(page.headers.get("referrer-policy"), "no-referrer");
  await call("me", {}, 401);
  await call("me", {}, 403, "", { origin: "https://invalid.example" });
  await call("me", {}, 403, "", { "x-fts-account": "" });
  await call("me", { padding: "a".repeat(8192) }, 413);
  await call("signup", { name: "Sample", email, password: "short" }, 400);
  await call("login", { email: { $ne: null }, password }, 400);
  await call("login", { email, password: { $gt: "" } }, 400);
  await call("forgot", { email: [email] }, 400);
  await call("verify", { token: { $exists: true } }, 400);
  console.log(
    "Passed scoped database access, origin, headers, size and account validation.",
  );

  const signup = await call("signup", {
    email: " " + email.toUpperCase() + " ",
    name: "Sample",
    password,
    role: "admin",
    verified: true,
  });
  assert.equal(signup.email, email);
  assert.equal(signup.verified, false);
  assert.equal(signup.code.length, 43);
  const row = await members.findOne({ email });
  assert.ok(!row.role && row.password !== password && row.salt);
  assert.equal(row.recovery, hash(signup.code));
  const initial = cookie;
  assert.ok(
    await sessions.findOne({
      owner: row._id,
      hash: hash(initial.split("=")[1]),
    }),
  );
  const profile = await call("me");
  assert.ok(
    !(
      "code" in profile ||
      "password" in profile ||
      "salt" in profile ||
      "recovery" in profile
    ),
  );
  await call("signup", { email, name: "Duplicate", password }, 409);
  const expired = mailToken("verify");
  await db
    .collection("emailCodes")
    .updateOne({ hash: hash(expired) }, { $set: { expires: new Date(0) } });
  await call("verify", { token: expired }, 400);
  await call("resend");
  const verify = mailToken("verify");
  const challenge = await db
    .collection("emailCodes")
    .findOne({ hash: hash(verify) });
  assert.ok(challenge && !JSON.stringify(challenge).includes(verify));
  assert.equal((await call("verify", { token: verify })).verified, true);
  await call("verify", { token: verify }, 400);
  await call("logout");
  await call("me", {}, 401, initial);
  await call("login", { email, password: random() }, 401);
  await call("login", { email, password });
  const previous = cookie;
  await call("login", { email, password }, 200, "");
  const second = cookie;
  const forgot = await call("forgot", { email });
  assert.deepEqual(
    forgot,
    await call("forgot", { email: random() + "@example.com" }),
  );
  const stale = mailToken("reset");
  await call("change", { current: random(), password: updated }, 401);
  const change = await call("change", { current: password, password: updated });
  assert.notEqual(change.code, signup.code);
  await call("me", {}, 401, previous);
  await call("me", {}, 401, second);
  await call("reset", { token: stale, password }, 401);
  await call("recover", { email, code: signup.code, password }, 401);
  const recover = await call("recover", { email, code: change.code, password });
  assert.notEqual(recover.code, change.code);
  await call("recover", { email, code: change.code, password: updated }, 401);
  await call("forgot", { email });
  const reset = mailToken("reset");
  const beforeReset = cookie;
  await call("reset", { token: reset, password: updated });
  await call("reset", { token: reset, password }, 401);
  await call("me", {}, 401, beforeReset);
  await call("login", { email, password }, 401);
  await call("login", { email, password: updated });
  console.log(
    "Passed signup, sign-in, verification, logout, session revocation, password change and both recovery methods.",
  );

  const product = await db
    .collection("products")
    .findOne({ active: true, "stock.M": { $gt: 0 } });
  const result = await fetch(origin + "/api/checkout/", {
    method: "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify({ cart: [{ slug: product.slug, size: "M", qty: 1 }] }),
  });
  assert.equal(result.status, 200);
  const { code } = await result.json();
  await db.collection("demoOrders").insertMany([
    { _id: guestId, email, code: "GUEST", items: [], createdAt: new Date() },
    {
      _id: otherId,
      customerId: new ObjectId(),
      email,
      code: "OTHER",
      items: [],
      createdAt: new Date(),
    },
  ]);
  assert.deepEqual(
    (await call("me")).orders.map((o) => o.code),
    [code],
  );
  await members.updateOne({ _id: row._id }, { $set: { disabled: true } });
  await call("me", {}, 401);
  await members.updateOne({ _id: row._id }, { $set: { disabled: false } });
  await sessions.updateMany(
    { owner: row._id },
    { $set: { expires: new Date(0) } },
  );
  await call("me", {}, 401);
  // Allow for a minute boundary during this test.
  const unused = random() + "@example.com";
  let minute = Math.floor(Date.now() / 60000);
  for (let i = 0; i < 3; i++) {
    await call("forgot", { email: unused });
    const now = Math.floor(Date.now() / 60000);
    if (minute !== now) {
      minute = now;
      i = 0;
    }
  }
  await call("forgot", { email: unused.toUpperCase() }, 429);
  console.log(
    "Passed checkout ownership, guest isolation, suspension, session expiry and per-address throttling.",
  );
} finally {
  const row = await members.findOne({ email });
  if (row) {
    await db.collection("emailCodes").deleteMany({ id: row._id });
    await db.collection("demoOrders").deleteMany({ customerId: row._id });
    await db.collection("messages").deleteMany({ to: email });
    await sessions.deleteMany({ owner: row._id });
    await members.deleteOne({ _id: row._id });
  }
  await db
    .collection("demoOrders")
    .deleteMany({ _id: { $in: [guestId, otherId] } });
  await client.close();
}
