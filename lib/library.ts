import { available } from "./modules";
import articles from "@/data/guides.json";
const photos: Record<string, string> = {
  hoodies: "/item-5.webp",
  sweatpants: "/item-6.webp",
  shorts: "/item-7.webp",
  sets: "/item-8.webp",
  tracksuits: "/item-10.webp",
  shirts: "/item-12.webp",
};
const journal: Entry[] = articles.map((g, i) => ({
  ...g,
  kind: "blog",
  rank: i + 10,
  published: true,
  revision: 0,
  image: photos[g.related],
}));
import { cache } from "react";
import { connection } from "next/server";
import { database, preview } from "./server";
import { defaults, Entry } from "./content";
export async function allContent() {
  const map = new Map(
    [...defaults, ...journal].map((e) => [e.kind + "/" + e.slug, e]),
  );
  if (!preview && process.env.MONGODB_URI) {
    const rows = await database()
      .collection<Entry & { _id: string }>("content")
      .find()
      .toArray();
    for (const { _id, ...entry } of rows) map.set(_id, entry);
  }
  return [...map.values()].sort(
    (a, b) => a.rank - b.rank || a.title.localeCompare(b.title),
  );
}
export const visibleContent = cache(async () => {
  if (!preview) await connection();
  const [entries, windows] = await Promise.all([
    allContent(),
    preview || !process.env.MONGODB_URI
      ? []
      : database()
          .collection("journalPlans")
          .find({}, { projection: { slug: 1, plan: 1 } })
          .toArray(),
  ]);
  const plans = new Map(windows.map((w) => [w.slug, w.plan]));
  return entries.filter(
    (e) => e.published && (e.kind !== "blog" || available(plans.get(e.slug))),
  );
});
export const published = cache(async () =>
  (await visibleContent()).map((e) => ({ ...e, keyword: "" })),
);
export function storeEntries(entries: Entry[], page: string, group = page) {
  let count = 0;
  return entries
    .filter(
      (e) =>
        e.kind === "category" ||
        e.kind === "landing" ||
        (e.kind === "blog" && e.related === group && count++ < 3),
    )
    .map((e) => ({
      ...e,
      keyword: "",
      image: "",
      body: e.slug === page ? e.body : "",
    }));
}
