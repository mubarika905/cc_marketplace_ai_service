import { colors } from "./commerce";
import type { Product } from "./shop";
import { toneSizes } from "./merchandise";

export const facetKeys = ["gender", "category", "size", "color"] as const;
export type Facet = (typeof facetKeys)[number];
export type Filters = Record<Facet, string[]> & {
  min: string;
  max: string;
  stock: boolean;
  sort: string;
};
export const cleanFilters: Filters = {
  gender: [],
  category: [],
  size: [],
  color: [],
  min: "",
  max: "",
  stock: false,
  sort: "",
};
export function readFilters(params: URLSearchParams): Filters {
  const state = { ...cleanFilters };
  for (const key of facetKeys)
    state[key] = Array.from(new Set(params.getAll(key).filter(Boolean)));
  for (const key of ["min", "max"] as const) {
    const n = params.get(key);
    if (n && /^\d{1,6}(\.\d{1,2})?$/.test(n)) state[key] = n;
  }
  state.stock = params.get("stock") === "1";
  const sort = params.get("sort");
  if (sort === "asc" || sort === "desc") state.sort = sort;
  return state;
}
export function writeFilters(params: URLSearchParams, f: Filters) {
  for (const key of facetKeys) {
    params.delete(key);
    for (const v of f[key]) params.append(key, v);
  }
  for (const key of ["min", "max", "sort"] as const) {
    if (f[key]) params.set(key, f[key]);
    else params.delete(key);
  }
  if (f.stock) params.set("stock", "1");
  else params.delete("stock");
  return params;
}
export function matchTone(p: Product, f: Filters) {
  if (
    (f.category.length && !f.category.includes(p.category)) ||
    (f.gender.length && !f.gender.includes(p.gender)) ||
    (f.min !== "" && p.price < Number(f.min)) ||
    (f.max !== "" && p.price > Number(f.max))
  )
    return;
  const options = colors(p).filter(
    (t) => !f.color.length || f.color.includes(t.color),
  );
  const match = options.find((t) => {
    const sizes = toneSizes(p, t);
    return f.size.length
      ? f.size.some((s) => sizes.includes(s))
      : sizes.length > 0;
  });
  return match || (!f.stock && !f.size.length ? options[0] : undefined);
}
export function filterChoices(list: Product[], key: Facet, f: Filters) {
  const options = new Set(
    list.flatMap((p) =>
      key === "color"
        ? colors(p).map((t) => t.color)
        : key === "size"
          ? p.sizes
          : [p[key]],
    ),
  );
  return Array.from(options, (value) => ({
    value,
    count: list.filter((p) => matchTone(p, { ...f, [key]: [value] })).length,
  }));
}
