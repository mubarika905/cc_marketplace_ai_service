import { publicConfig } from "@/lib/commerce";
import { settings } from "@/lib/config";
export async function generateMetadata() {
  const c = await settings();
  return {
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: "YourTracksuit",
      url: "/",
      title: c.homeTitle,
      description: c.description,
      images: [c.hero || "/campaign.webp"],
    },
  };
}
import Store from "./store";
import { published, storeEntries } from "@/lib/library";
import { live, preview, database } from "@/lib/server";
import { storefrontProducts, recentReviews } from "@/lib/reviews";
import { inStock } from "@/lib/merchandise";
import { StoreSchema } from "./seo";
export default async function Home() {
  const [catalog, config, feedback, entries] = await Promise.all([
    storefrontProducts(),
    settings(),
    recentReviews(),
    published(),
  ]);
  const eligible = catalog.filter(inStock).map((p) => p.slug);
  const best =
    live && eligible.length
      ? await database()
          .collection("orders")
          .aggregate<{ _id: string }>([
            {
              $match: {
                status: "paid",
                fulfillment: { $ne: "Cancelled" },
                $or: [{ refunded: 0 }, { refunded: { $exists: false } }],
              },
            },
            { $unwind: "$items" },
            { $match: { "items.slug": { $in: eligible } } },
            { $group: { _id: "$items.slug", units: { $sum: "$items.qty" } } },
            { $sort: { units: -1, _id: 1 } },
            { $limit: 4 },
          ])
          .toArray()
      : [];
  return (
    <>
      <StoreSchema config={config} />
      <Store
        config={publicConfig(config)}
        catalog={catalog}
        bestSellers={best.map((item) => item._id)}
        reviews={feedback
          .filter((r) => catalog.some((p) => p.slug === r.slug))
          .slice(0, 3)}
        live={live}
        preview={preview}
        page="home"
        entries={storeEntries(entries, "home")}
      />
    </>
  );
}
