import { pick, type Extra } from "./commerce";
import type sample from "@/data/catalog.json";
export type Product = (typeof sample)[number] &
  Extra & {
    stock?: Record<string, number>;
    gallery?: string[];
  };
export type Line = { tone?: string; slug: string; size: string; qty: number };
export type Order = {
  hasDesign?: boolean;
  id: string;
  code: string;
  customerId?: string;
  createdAt: string;
  total: number;
  items: (Line & { name: string; color: string; cents: number })[];
  status: string;
  fulfillment: string;
  email?: string;
  address?: string;
  carrier?: string;
  request?: { kind: string; reason: string; status: string };
  refunded?: number;
  service?: string;
  shippingCost?: number;
  discount?: number;
  giftUsed?: number;
  pointsUsed?: number;
  earned?: number;
  reviewsOn?: boolean;
  photosOn?: boolean;
  tax?: number;
  refundPending?: number;
  tracking?: string;
  note?: string;
  revision: number;
};
export const categories: Record<string, string> = {
  hoodies: "Fleece Hoodies",
  sweatpants: "Fleece Sweatpants",
  shorts: "Fleece Shorts",
  sets: "Matching Sweat Sets",
  tracksuits: "Fleece Tracksuits",
  shirts: "Fleece Shirts",
};
export const pages: Record<string, string> = {
  shop: "Shop All",
  men: "Men’s Fleece",
  women: "Women’s Fleece",
  ...categories,
};
export const money = (n: number) =>
  "$" +
  n.toLocaleString("en-US", {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });
export function itemsFor(products: Product[], page: string) {
  return products.filter(
    (p) =>
      page === "shop" || p.category === page || p.gender.toLowerCase() === page,
  );
}
export function parseCart(data: unknown, products: Product[]) {
  if (!Array.isArray(data) || !data.length || data.length > 50)
    throw Error("Invalid bag");
  const seen = new Set<string>();
  return data.map((line): Line => {
    if (line?.tone !== undefined && typeof line.tone !== "string")
      throw Error("Invalid color");
    const product = pick(
      products.find((p) => p.slug === line?.slug),
      line?.tone,
    );
    if (
      !product ||
      !product.sizes.includes(line.size) ||
      (product.stock && line.qty > (product.stock[line.size] ?? 0)) ||
      !Number.isSafeInteger(line.qty) ||
      line.qty < 1 ||
      line.qty > 10
    )
      throw Error("Invalid item");
    const key = line.slug + ":" + (line.tone || "") + ":" + line.size;
    if (seen.has(key)) throw Error("Duplicate item");
    seen.add(key);
    return {
      ...(line.tone ? { tone: line.tone } : {}),
      slug: product.slug,
      size: line.size,
      qty: line.qty,
    };
  });
}
