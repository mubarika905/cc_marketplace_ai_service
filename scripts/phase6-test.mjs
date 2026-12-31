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

const original = await db.collection("settings").findOne({ _id: "store" });
let revision;
const get = async (path) => {
  const r = await fetch(root + path);
  assert.equal(r.status, 200, path);
  return r.text();
};
const metric = async (name, value, status, origin = root) => {
  const r = await fetch(root + "/api/metrics/", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ name, value }),
  });
  assert.equal(r.status, status, name);
};
try {
  await call("searchReport", {}, 401);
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

  const guides = JSON.parse(
    readFileSync(new URL("../data/guides.json", import.meta.url), "utf8"),
  );
  assert.equal(guides.length, 30);
  const pages = [
    "/womens-fleece-shorts/",
    "/mens-sweat-sets/",
    "/womens-sweat-sets/",
    "/womens-fleece-tracksuits/",
    "/mens-fleece-shirts/",
    "/womens-fleece-shirts/",
    "/mens-fleece-sweatpants/",
    "/womens-fleece-sweatpants/",
  ];
  const blog = await get("/blog/");
  for (const g of guides) {
    assert.ok(
      start.entries.find(
        (e) =>
          e.kind === "blog" && e.slug === g.slug && e.keyword === g.keyword,
      ),
      g.keyword,
    );
    const path = "/blog/" + g.slug + "/";
    assert.ok(blog.includes('href="' + path + '"'), path);
    pages.push(path);
  }
  const links = new Set();
  for (let i = 0; i < pages.length; i += 4)
    await Promise.all(
      pages.slice(i, i + 4).map(async (path) => {
        const html = await get(path);
        if (path.startsWith("/blog/")) {
          assert.ok(
            html.includes("BlogPosting") && html.includes("BreadcrumbList"),
            path,
          );
          for (const [, link] of html.matchAll(/<a [^>]*?href="(\/[^"]*)"/g))
            links.add(link);
        } else assert.ok(html.includes('href="/blog/'), path);
      }),
    );
  for (const link of links) if (!pages.includes(link)) await get(link);
  console.log(
    "Checked 30 articles, 8 landing pages and",
    links.size,
    "internal destinations",
  );
  await metric("CLS", 0, 404);
  let cfg = {
    ...start.config,
    watchTerms: "test private fleece query",
    shoppingLabel: "Winter & travel",
    vitalsOn: true,
    monitorOn: true,
    rankOn: false,
  };
  await call("settings", { config: cfg });
  revision = cfg.revision + 1;
  const feed = await get("/feed.xml/");
  assert.ok(
    feed.includes("Winter &amp; travel") &&
      feed.includes("g:google_product_category"),
  );
  await metric("LCP", 1000, 403, "https://example.org");
  await metric("bad", 1000, 400);
  for (const n of [1000, 1500, 2100, 4200]) await metric("LCP", n, 204);
  await metric("view_cart", 1, 204);
  const report = await call("searchReport", { refresh: true });
  assert.ok(report.tested >= 20);
  assert.equal(report.clusters.length, 4);
  assert.ok(report.rows.some((x) => x.keyword === "test private fleece query"));
  assert.ok(!(await get("/shop/")).includes("test private fleece query"));
  assert.equal(
    report.rows.find((x) => x.keyword === "wholesale hoodies").kd,
    36,
  );
  assert.equal(report.rows.filter((x) => x.kd != null).length, 10);
  assert.ok(report.rows.some((x) => !x.paths.length && x.volume));
  assert.equal(report.metrics.find((m) => m.name === "LCP").p75, 2100);
  assert.ok(report.metrics.find((m) => m.name === "view_cart").count);
  console.log("Link monitor", report.tested, report.issues.slice(0, 4));
  assert.ok(!report.issues.some((x) => x.includes(" · ")));
  await call("settings", {
    config: { ...cfg, linksOn: false, shoppingOn: false, revision },
  });
  revision++;
  assert.equal((await fetch(root + "/feed.xml/")).status, 404);
  assert.ok(
    !(await get("/blog/wholesale-hoodies/")).includes(
      'href="/blog/bulk-hoodies/"',
    ),
  );
  await call("signOut");
  console.log(
    "Search gaps, monitor, feed switch, consent settings, validation, event counts and p75 passed",
  );
} finally {
  if (revision) {
    const c = db.collection("settings");
    if (original) await c.replaceOne({ _id: "store", revision }, original);
    else await c.deleteOne({ _id: "store", revision });
  }
  await dbClient.close();
}
