import assert from "node:assert/strict";
import sample from "../data/catalog.json" with { type: "json" };

const root = new URL(process.argv[2] || "http://127.0.0.1:3100");
assert.ok(["localhost", "127.0.0.1"].includes(root.hostname));
const get = (path) => fetch(new URL(path, root));
const home = await (await get("/")).text();
assert.match(home, /Preview store/);
assert.match(home, /noindex/);
const paths = new Set([
  "shop",
  "men",
  "women",
  ...sample.map((p) => p.category),
]);
for (const slug of paths) {
  assert.equal((await get("/" + slug + "/")).status, 200, slug);
}
for (const p of sample) {
  const r = await get("/products/" + p.slug + "/");
  assert.equal(r.status, 200, p.slug);
  assert.ok((await r.text()).includes(p.name), p.slug);
  assert.equal((await get(p.image)).status, 200, p.image);
}
assert.equal((await get("/products/missing/")).status, 404);
console.log(
  "Checked homepage, collections, product pages, images and missing item",
);
const line = { slug: sample[0].slug, size: "M", qty: 2 };
const post = (cart) =>
  fetch(new URL("/api/checkout/", root), {
    method: "POST",
    headers: { "content-type": "application/json", origin: root.origin },
    body: JSON.stringify({ cart }),
  });
for (const bad of [
  [],
  [line, line],
  [{ ...line, qty: 11 }],
  [{ ...line, qty: 0 }],
  [{ ...line, qty: 1.5 }],
  [{ ...line, size: "unknown" }],
  [{ ...line, slug: "missing" }],
]) {
  assert.equal((await post(bad)).status, 400);
}
const valid = await post([line]);
assert.equal(valid.status, 200);
assert.match((await valid.json()).code, /^DEMO-[0-9A-F]{8}$/);
console.log("Checkout accepted one demo bag and rejected seven invalid bags");
