import { cache } from "react";
import { available as inWindow, type WindowPlan } from "./modules";
import type { ClientSession, MongoClient } from "mongodb";
import { storeClient } from "./mongo.mjs";
import sample from "@/data/catalog.json";
import { sampleDetails } from "./sample-details";
import type { Product } from "./shop";
import { connection } from "next/server";
import { published } from "./library";
export const preview = process.env.SITES_PREVIEW === "1";
export const live = !preview && process.env.CHECKOUT_MODE === "stripe";
export const url = process.env.SITE_URL || "http://localhost:3000";
const globalForMongo = globalThis as typeof globalThis & {
  fitTrackMongoClient?: MongoClient;
};
export function database() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw Error("Missing database configuration");
  globalForMongo.fitTrackMongoClient ??= storeClient(uri);
  return globalForMongo.fitTrackMongoClient.db(
    process.env.MONGODB_DB || "fittracksuite",
  );
}
export async function transaction<T>(fn: (s: ClientSession) => Promise<T>) {
  database();
  return globalForMongo.fitTrackMongoClient!.withSession((s) =>
    s.withTransaction(() => fn(s)),
  );
}
export const products = cache(async (): Promise<Product[]> => {
  if (preview) return sample.map(sampleDetails);
  await connection();
  if (!process.env.MONGODB_URI && !live) return sample.map(sampleDetails);
  const available = (await published())
    .filter((e) => e.kind === "category")
    .map((e) => e.slug);
  const list = await database()
    .collection<
      Product & { active: boolean; approved: boolean; plan?: WindowPlan }
    >("products")
    .find(
      {
        active: true,
        category: { $in: available },
        ...(live ? { approved: true } : {}),
      },
      {
        projection: {
          _id: 0,
          slug: 1,
          name: 1,
          price: 1,
          color: 1,
          description: 1,
          image: 1,
          plan: 1,
          gallery: 1,
          sku: 1,
          sale: 1,
          hex: 1,
          tones: 1,
          gsm: 1,
          fabric: 1,
          fit: 1,
          care: 1,
          chart: 1,
          metaTitle: 1,
          metaDescription: 1,
          alt: 1,
          stock: 1,
          modelFit: 1,
          category: 1,
          gender: 1,
          sizes: 1,
        },
      },
    )
    .toArray();
  const normalized = list
    .filter((p) => inWindow(p.plan))
    .map(({ plan, ...p }) => ({
      ...p,
      sale: inWindow(plan, true) ? p.sale : undefined,
    }))
    .map((p) => ({
      ...p,
      regular: p.price,
      price: p.sale || p.price,
      tones: p.tones?.map((t) => ({
        ...t,
        stock: Object.fromEntries(
          p.sizes.map((s) => [s, Math.min(10, t.stock[s] || 0)]),
        ),
      })),
      stock: Object.fromEntries(
        p.sizes.map((s) => [s, Math.min(10, p.stock?.[s] ?? 0)]),
      ),
    }));
  return live ? normalized : normalized.map(sampleDetails);
});
