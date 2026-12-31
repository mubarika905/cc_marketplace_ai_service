import { relatedLinks } from "@/lib/commerce";
import type { MetadataRoute } from "next";
import { products, url } from "@/lib/server";
import { pages, itemsFor } from "@/lib/shop";
import { published } from "@/lib/library";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.ALLOW_INDEXING !== "true") return [];
  const catalog = await products(),
    entries = await published();
  return [
    "/",
    "/size-guide/",
    "/bulk-order/",
    "/wholesale/",
    ...["hoodies", "sweatpants", "sets", "shirts", "tracksuits", "shorts"].map(
      (k) => "/wholesale/" + k + "/",
    ),
    "/blog/",
    "/about/",
    "/shipping-policy/",
    "/returns-exchanges/",
    "/privacy-policy/",
    ...(catalog.length ? ["/custom/", "/custom/fleece-pants/", "/custom/fleece-shorts/", "/custom/fleece-shirts/", "/custom/fleece-tracksuits/"] : []),
    ...catalog.map((p) => "/custom/" + p.slug + "/"),
    "/faq/",
    "/help/contact/",
    ...relatedLinks(catalog, "shop")
      .filter(([slug]) =>
        entries.some((e) => e.kind === "landing" && e.slug === slug),
      )
      .map(([slug]) => "/" + slug + "/"),
    ...entries
      .filter((e) => e.kind === "blog")
      .map((e) => "/blog/" + e.slug + "/"),
    ...new Set(
      ["shop", "men", "women", ...catalog.map((p) => p.category)]
        .filter((k) => itemsFor(catalog, k).length)
        .map((k) => "/" + k + "/"),
    ),
    ...catalog.map((p) => "/products/" + p.slug + "/"),
  ].map((path) => {
    const product = path.startsWith("/products/")
      ? catalog.find((p) => path === "/products/" + p.slug + "/")
      : undefined;
    return {
      url: new URL(path, url).href,
      ...(product
        ? {
            images: [
              ...new Set([product.image, ...(product.gallery || [])]),
            ].map((image) => new URL(image, url).href),
          }
        : {}),
    };
  });
}
