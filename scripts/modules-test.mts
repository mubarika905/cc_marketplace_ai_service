import assert from "node:assert/strict";
import * as m from "../lib/modules";
const rows = Array.from({ length: 24 }, (_, i) => ({
  id: String(i),
  title: "Blue fleece",
  detail: "women",
  state: i % 2 ? "Draft" : "Active",
  group: "Products",
  amount: i,
}));
assert.equal(
  m.pageRows(rows, "blue women", "Draft", 2, 10, "Amount").items.length,
  2,
);
assert.equal(m.pageRows(rows, "fleece", "", 1, 10, "Amount").items[0].id, "23");
console.log("Phase 7 filters and pagination passed");
const plan = {
  from: "2030-01-01",
  until: "2030-03-01",
  saleFrom: "2030-02-01",
};
assert(!m.available(plan, false, "2029"));
assert(m.available(plan, false, "2030-01-01"));
assert(!m.available(plan, false, "2030-03-01"));
assert(!m.available(plan, true, "2030-01-02"));
console.log("Phase 8 publication boundaries and sales passed");
import { info, pathFor } from "../lib/info";
for (const [k, [, slug]] of Object.entries(info))
  assert.equal(pathFor(k), "/" + slug + "/");
assert.equal(pathFor("contact"), "/help/contact/");
console.log("Phase 9 policy routes passed");
import { validQuote, nextSteps, eligible } from "../lib/trade";
assert(!validQuote(10, "2000-01-01"));
assert(validQuote(12, "2099-12-31"));
assert(!eligible("other", "one,two"));
assert(!nextSteps.Requested.includes("Delivered"));
console.log("Phase 10 quotation expiry, stages and eligibility passed");
import { clamp, templates } from "../lib/design";
import { artwork } from "../lib/artwork";
import sharp from "sharp";
assert.equal(clamp(102, 0, 100), 100);
assert.deepEqual(templates("bad"), {});
await assert.rejects(artwork("data:image/svg+xml;base64,QQ=="));
const bytes = await sharp({
  create: { width: 40, height: 40, channels: 3, background: "red" },
})
  .png()
  .toBuffer();
assert.match(
  await artwork("data:image/png;base64," + bytes.toString("base64")),
  /^data:image\/webp/,
);
console.log(
  "Phase 11 placement, template fallback, artwork conversion and invalid file checks passed",
);
import { selection, charts, recommend } from "../lib/fit";
assert.equal(selection(["a", "b", "c", "d"], "e").length, 4);
const fits = charts("shirts,S,36,0,0,0,0\nshirts,M,38,0,0,0,0", "shirts");
assert.equal(recommend(fits, [36], false)[0].size, "S");
assert.equal(recommend(fits, [36], true)[0].size, "M");
assert.equal(recommend(fits, [40], false).length, 0);
console.log("Phase 12 comparison cap and fit rules passed");
