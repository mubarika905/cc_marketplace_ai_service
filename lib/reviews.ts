import { settings } from "./config";
import { cache } from "react";
import { database, live, preview, products } from "./server";
import type { Product } from "./shop";

export type Review = {
  photo?: string;
  slug: string;
  stars: number;
  fit: "Small" | "True to size" | "Large";
  text: string;
};
type RecordRow = Review & {
  bytes?: import("mongodb").Binary;
  _id: string;
  status: "pending" | "published" | "hidden";
  createdAt: Date;
};
export const reviews = () =>
  database().collection<RecordRow>(
    live ? "productReviews" : "demoProductReviews",
  );
const enabled = () => !preview && !!process.env.MONGODB_URI;
export async function recentReviews(slug?: string): Promise<Review[]> {
  if (!enabled() || !(await settings()).reviewsOn) return [];
  return reviews()
    .find(
      { status: "published", ...(slug ? { slug } : {}) },
      { projection: { _id: 0, slug: 1, stars: 1, fit: 1, text: 1, photo: 1 } },
    )
    .sort({ createdAt: -1 })
    .limit(slug ? 20 : 6)
    .toArray();
}
export const storefrontProducts = cache(async (): Promise<Product[]> => {
  const list = await products();
  if (!enabled() || !list.length || !(await settings()).reviewsOn) return list;
  const rows = await reviews()
    .aggregate<{ _id: string; average: number; count: number }>([
      {
        $match: { status: "published", slug: { $in: list.map((p) => p.slug) } },
      },
      {
        $group: {
          _id: "$slug",
          average: { $avg: "$stars" },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();
  const bySlug = new Map(
    rows.map((r) => [r._id, { average: r.average, count: r.count }]),
  );
  return list.map((p) => ({ ...p, rating: bySlug.get(p.slug) }));
});
