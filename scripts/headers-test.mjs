import assert from "node:assert/strict";
const base = "http://localhost:3200";
for (const path of [
  "/",
  "/shop/",
  "/blog/",
  "/admin/",
  "/account/",
  "/track/",
  "/bulk-order/",
  "/custom/mens-fleece-hoodie/",
  "/privacy-policy/",
]) {
  const r = await fetch(base + path);
  assert.ok(r.ok, path);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.ok(r.headers.get("permissions-policy")?.includes("camera=()"));
  assert.match(
    r.headers.get("content-security-policy"),
    /frame-ancestors 'none'/,
  );
  if (["/account/", "/admin/", "/track/"].includes(path)) {
    assert.match(r.headers.get("cache-control"), /no-store/);
    assert.match(r.headers.get("x-robots-tag"), /noindex/);
  }
  await r.text();
}
const robots = await fetch(base + "/robots.txt");
assert.equal(robots.status, 200);
assert.match(await robots.text(), /Disallow: \//);
console.log(
  "Public and private headers, framing, sensitive cache policy and demo robots passed",
);
