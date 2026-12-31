import { quote, type Config } from "./commerce";
export type Priced = { slug: string; cents: number; qty: number };
export function bundles(config: Config) {
  return config.bundles
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [first, second, n] = line.split(",");
      return { first, second, percent: Number(n) };
    });
}
export function offerPrice(
  s: Config,
  items: Priced[],
  code: string,
  express: boolean,
) {
  const subtotal = items.reduce((n, p) => n + p.cents * p.qty, 0);
  const standard = quote(s, subtotal, code, express);
  let discount = standard.discount,
    reason = "";
  if (s.quantityOff && items.reduce((n, p) => n + p.qty, 0) >= s.quantityFrom) {
    const saving = Math.round((subtotal * s.quantityOff) / 100);
    if (saving > discount) {
      discount = saving;
      reason = "Quantity discount";
    }
  }
  for (const rule of bundles(s)) {
    const count = (slug: string) =>
      items.reduce((n, i) => (i.slug === slug ? n + i.qty : n), 0);
    const sets = Math.min(count(rule.first), count(rule.second));
    if (!sets) continue;
    const pair =
      items.find((i) => i.slug === rule.first)!.cents +
      items.find((i) => i.slug === rule.second)!.cents;
    const saving = Math.round((sets * pair * rule.percent) / 100);
    if (saving > discount) {
      discount = saving;
      reason = "Bundle discount";
    }
  }
  const { shipping } = quote(
    { ...s, percent: 0 },
    subtotal - discount,
    "",
    express,
  );
  return {
    ...standard,
    shipping,
    discount,
    due: subtotal - discount + shipping,
    ...(reason ? { reason } : {}),
  };
}
