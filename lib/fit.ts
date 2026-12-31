export const fields = [
  "Price",
  "Fabric",
  "GSM",
  "Fit",
  "Sizes",
  "Availability",
  "Customization",
];
export function selection(ids: string[], slug: string) {
  return ids.includes(slug)
    ? ids.filter((s) => s !== slug)
    : ids.length < 4
      ? [...ids, slug]
      : ids;
}
export type Measure = { size: string; values: number[] };
export function charts(raw: string, key: string) {
  return raw.split("\n").flatMap((line) => {
    const [slug, size, ...nums] = line
      .trim()
      .split(",")
      .map((x) => x.trim());
    return slug === key &&
      size &&
      nums.length === 5 &&
      nums.every((n) => Number.isFinite(+n) && +n >= 0) &&
      nums.some((n) => +n > 0)
      ? [{ size, values: nums.map(Number) }]
      : [];
  });
}
export function recommend(rows: Measure[], values: number[], relaxed: boolean) {
  return rows
    .filter((r) =>
      r.values.every(
        (v, i) =>
          !v || (values[i] > 0 && values[i] + (relaxed && i < 3 ? 1 : 0) <= v),
      ),
    )
    .sort(
      (a, b) =>
        a.values.reduce((s, n) => s + n, 0) -
        b.values.reduce((s, n) => s + n, 0),
    );
}
