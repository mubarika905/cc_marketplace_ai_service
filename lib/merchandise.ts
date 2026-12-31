import { colors, sku, type Config, type Tone } from "./commerce";
import { money, type Product } from "./shop";

export const intro: Record<string, string> = {
  men: "Shop men’s fleece hoodies, cargo sweatpants, shorts and zip tracksuits. Find a matching set or choose your top and bottoms separately.",
  women:
    "Explore women’s fleece, from oversized hoodies and wide-leg pants to matching sets. Compare colors and find your size.",
  shop: "Browse the full fleece collection. Compare hoodies, pants, shorts, shirts and matching sets by color, size and price.",
};
export function productPath(p: Pick<Product, "slug">, color = "", size = "") {
  const params = new URLSearchParams();
  if (color) params.set("color", color);
  if (size) params.set("size", size);
  return (
    "/products/" + p.slug + "/" + (params.size ? "?" + params.toString() : "")
  );
}
export function toneSizes(p: Product, t: Tone) {
  return p.sizes.filter((s) => (!t.id && !p.stock) || t.stock[s] > 0);
}
export function inStock(p: Product) {
  return colors(p).some((t) => toneSizes(p, t).length > 0);
}
export function pairWith(p: Product, catalog: Product[]) {
  const pairing: Record<string, string[]> = {
    hoodies: ["sweatpants", "shorts"],
    sweatpants: ["hoodies", "shirts"],
    shorts: ["hoodies", "shirts"],
    shirts: ["sweatpants", "shorts"],
    sets: ["shirts"],
    tracksuits: ["shirts"],
  };
  const categories = pairing[p.category] || [];
  const score = (q: Product) =>
    categories.indexOf(q.category) +
    (colors(q).some((c) => c.color === p.color) ? -2 : 0);
  return catalog
    .filter(
      (q) =>
        q.gender === p.gender &&
        q.slug !== p.slug &&
        categories.includes(q.category) &&
        inStock(q),
    )
    .sort((a, b) => score(a) - score(b))
    .slice(0, 4);
}
export function deliveryText(c: Config) {
  const fee = c.shippingFee
    ? "US shipping " +
      money(c.shippingFee) +
      (c.freeOver ? " · Free from " + money(c.freeOver) : "")
    : "Free US shipping";
  return fee + (c.delivery ? " · " + c.delivery : "");
}
export function returnText(c: Config) {
  return (
    [c.returnDays ? c.returnDays + "-day returns" : "", c.returnFee]
      .filter(Boolean)
      .join(" · ") ||
    (c.returns.split("\n")[0].length <= 100 ? c.returns.split("\n")[0] : "") ||
    "Returns & exchanges"
  );
}
const normalize = (s: string) =>
  s.toLowerCase().replaceAll(/[’']/g, "").replaceAll(/[-_]/g, " ").trim();
export function searchStyles(products: Product[], query: string) {
  const q = normalize(query);
  const words = q.split(/\s+/);
  return products.flatMap((p) => {
    const size = p.sizes.find((s) => words.includes(s.toLowerCase())) || "";
    const fields = normalize(
      [p.name, p.slug, p.category, p.description, p.fit, p.fabric, p.sku].join(
        " ",
      ),
    );
    const matches = colors(p).flatMap((t) => {
      const sizes = toneSizes(p, t);
      const code = p.sizes.find((s) => normalize(sku(p, t.id, s)) === q);
      if (code) return [{ p, t, size: code, score: 3 }];
      if (size && !sizes.includes(size)) return [];
      const color = normalize(t.color);
      const matched = words.every((w) => {
        if (/^(men|women)s?$/.test(w))
          return p.gender.toLowerCase() === w.replace(/s$/, "");
        if (size && w === size.toLowerCase()) return true;
        const term = w.length > 2 ? w.replace(/s$/, "") : w;
        return color.includes(term) || fields.includes(term);
      });
      if (!matched) return [];
      return [
        {
          p,
          t,
          size,
          score: (q && q.includes(color) ? 1 : 0) + (sizes.length ? 1 : 0),
        },
      ];
    });
    return matches.sort((a, b) => b.score - a.score).slice(0, 1);
  });
}
