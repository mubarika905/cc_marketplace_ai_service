import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import catalog from "../data/catalog.json" with { type: "json" };
import { type Product, itemsFor } from "../lib/shop";
import { colors, initial, selectLanding, sku } from "../lib/commerce";
import {
  deliveryText,
  returnText,
  inStock,
  pairWith,
  searchStyles,
  productPath,
} from "../lib/merchandise";
import {
  cleanFilters,
  filterChoices,
  matchTone,
  readFilters,
  writeFilters,
} from "../lib/filters";
import { sampleDetails } from "../lib/sample-details";

const stock = Object.fromEntries(catalog[0].sizes.map((size) => [size, 0]));
const hoodie: Product = {
  ...catalog[0],
  sku: "FT-232",
  stock: { ...stock, L: 1 },
  tones: [
    {
      id: "plum",
      color: "Plum",
      hex: "#6c375a",
      gallery: ["/plum.webp"],
      stock: { ...stock, M: 2 },
    },
  ],
};
const sold: Product = { ...catalog[1], stock };
assert(!inStock(sold));
assert(inStock(hoodie));
assert(inStock(catalog[0]));
assert.equal(colors(hoodie).length, 2);
assert.equal(
  matchTone(hoodie, { ...cleanFilters, color: ["Plum"], size: ["M"] })?.id,
  "plum",
);
assert.equal(
  matchTone(hoodie, { ...cleanFilters, color: ["Plum"], size: ["L"] }),
  undefined,
);
assert.equal(
  matchTone(hoodie, {
    ...cleanFilters,
    color: ["Heather Grey", "Plum"],
    size: ["M", "XL"],
  })?.id,
  "plum",
);
assert.equal(matchTone(sold, { ...cleanFilters, stock: true }), undefined);
assert.equal(matchTone(hoodie, { ...cleanFilters, max: "67.99" }), undefined);
assert.equal(
  matchTone(hoodie, { ...cleanFilters, min: "68", max: "68" })?.id,
  "",
);
const men = selectLanding(catalog, "mens-fleece-hoodies");
assert.deepEqual(filterChoices(men, "gender", cleanFilters), [
  { value: "Men", count: 1 },
]);
assert.equal(
  filterChoices([hoodie], "size", { ...cleanFilters, color: ["Plum"] }).find(
    (s) => s.value === "L",
  )?.count,
  0,
);
const filtered = {
  ...cleanFilters,
  size: ["M", "XL"],
  color: ["Plum", "Heather Grey"],
  min: "50.00",
  sort: "desc",
  stock: true,
};
const url = writeFilters(new URLSearchParams("src=example"), filtered);
assert.deepEqual(readFilters(url), filtered);
assert.equal(writeFilters(url, cleanFilters).toString(), "src=example");
const result = searchStyles([hoodie], "Men's plum hoodie M")[0];
assert.equal(result.t.id, "plum");
assert.equal(result.size, "M");
assert.equal(
  productPath(result.p, result.t.id, result.size),
  "/products/mens-fleece-hoodie/?color=plum&size=M",
);
assert.equal(searchStyles([hoodie], "Plum hoodie L").length, 0);
assert.equal(searchStyles([hoodie], sku(hoodie, "plum", "M"))[0].t.id, "plum");
assert.equal(searchStyles([hoodie], "FT-232")[0].p.slug, hoodie.slug);
assert.equal(searchStyles([hoodie], "women").length, 0);
assert.equal(pairWith(hoodie, catalog)[0].category, "sweatpants");
assert.deepEqual(pairWith(hoodie, [hoodie, sold]), []);
assert.equal(
  deliveryText({
    ...initial,
    shippingFee: 5,
    freeOver: 85,
    delivery: "3–5 days",
  }),
  "US shipping $5 · Free from $85 · 3–5 days",
);
assert.equal(
  returnText({ ...initial, returnDays: 30, returnFee: "Return shipping $4" }),
  "30-day returns · Return shipping $4",
);
for (const p of catalog) {
  const example = sampleDetails(p);
  assert.ok(
    example.chart &&
      example.gsm &&
      example.care &&
      example.fit &&
      example.fabric,
  );
  assert.equal(example.gallery?.length, 3);
  assert.ok(example.gallery.every((path) => existsSync("public" + path)));
  assert.ok(itemsFor(catalog, p.category).includes(p));
}
console.log(
  "Storefront tests passed for variants, search, filters, stock, shipping, returns, recommendations and all sample galleries.",
);
