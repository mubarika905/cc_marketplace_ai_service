import type { Product } from "./shop";
import sample from "@/data/catalog.json";

// Illustrative data only for the bundled example styles. Never persisted or used in live checkout.
const fits = [
  "Relaxed · dropped shoulders",
  "High rise · wide leg",
  "Relaxed · above the knee",
  "Relaxed · matching top and bottom",
  "Oversized · dropped shoulders",
  "Tapered · cuffed ankle",
  "Relaxed · drawcord waist",
  "Relaxed · matching top and bottom",
  "Regular · stand collar",
  "Regular · full zip",
  "Regular · straight hem",
  "Relaxed · layering fit",
];
const hex = [
  "#a3a3a6",
  "#402c27",
  "#1f392e",
  "#b57378",
  "#e5dac9",
  "#17171b",
  "#a3a3a6",
  "#1f392e",
  "#1c2847",
  "#c5daef",
  "#583a32",
  "#efe5cf",
];
function measurements(p: Product) {
  const men = p.gender === "Men",
    short = p.category === "shorts",
    pants = short || p.category === "sweatpants",
    set = ["sets", "tracksuits"].includes(p.category);
  const columns: Record<string, number[]> = {};
  if (!pants) {
    columns["Chest"] = [men ? 40 : 38, 2];
    columns["Length"] = [men ? 26 : 23, 0.5];
    columns["Sleeve"] = [men ? 24 : 22, 0.5];
  }
  if (set || pants) {
    columns["Waist"] = [men ? 27 : 24, 2];
    columns["Rise"] = [men ? 11 : 10, 0.5];
    columns["Inseam"] = [short ? (men ? 7 : 5) : men ? 29 : 28, 0.5];
  }
  return [
    ["Size", ...Object.keys(columns)],
    ...p.sizes.map((s, i) => [
      s,
      ...Object.values(columns).map(([v, d]) => v + d * i),
    ]),
  ]
    .map((row) => row.join(" | "))
    .join("\n");
}
export function sampleDetails(p: Product): Product {
  const i = sample.findIndex(
    (s) =>
      s.slug === p.slug &&
      s.image === p.image &&
      s.category === p.category &&
      s.color === p.color,
  );
  if (i < 0) return p;
  const plush = ["shirts", "tracksuits"].includes(p.category);
  return {
    ...p,
    sampleSpecs: true,
    gallery:
      p.gallery && p.gallery.length > 1
        ? p.gallery
        : [
            p.image,
            "/samples/back-" + (i + 1) + ".webp",
            "/samples/detail-" + (i + 1) + ".webp",
          ],
    hex: p.hex || hex[i],
    fit: p.fit || fits[i],
    modelFit:
      p.modelFit ||
      (p.gender === "Men"
        ? "Model is 6′1″ and wears M"
        : "Model is 5′8″ and wears S"),
    fabric:
      p.fabric ||
      (plush ? "100% polyester fleece" : "80% cotton, 20% polyester fleece"),
    gsm: p.gsm || (plush ? 280 : p.category === "shorts" ? 300 : 360),
    care:
      p.care ||
      "Machine wash cold with similar colors. Air dry. Do not bleach.",
    chart: p.chart || measurements(p),
  };
}
