import { url, live } from "@/lib/server";
import { colors, sku, type Config } from "@/lib/commerce";
import { Product } from "@/lib/shop";
import { productPath } from "@/lib/merchandise";
export function Schema({ value }: { value: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          ...value,
        }).replaceAll("<", "\\u003c"),
      }}
    />
  );
}
export function StoreSchema({ config: c }: { config: Config }) {
  const condition = (fee: number, minValue: number, maxValue?: number) => ({
    "@type": "ShippingConditions",
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
    orderValue: {
      "@type": "MonetaryAmount",
      currency: "USD",
      minValue,
      maxValue,
    },
    shippingRate: { "@type": "MonetaryAmount", currency: "USD", value: fee },
  });
  return (
    <Schema
      value={{
        "@type": "OnlineStore",
        name: "YourTracksuit",
        url: new URL("/", url).href,
        logo: new URL(c.logo || "/icon.svg", url).href,
        description: c.description,
        email: c.email || undefined,
        telephone: c.phone || undefined,
        hasShippingService: live
          ? {
              "@type": "ShippingService",
              name: "Standard US shipping",
              fulfillmentType: "https://schema.org/FulfillmentTypeDelivery",
              shippingConditions:
                c.shippingFee && c.freeOver
                  ? [
                      condition(
                        c.shippingFee,
                        0,
                        Math.max(0, Math.round(c.freeOver * 100) - 1) / 100,
                      ),
                      condition(0, c.freeOver),
                    ]
                  : [condition(c.shippingFee, 0)],
            }
          : undefined,
        hasMerchantReturnPolicy:
          live && c.returnDays
            ? {
                "@type": "MerchantReturnPolicy",
                applicableCountry: "US",
                returnPolicyCategory:
                  "https://schema.org/MerchantReturnFiniteReturnWindow",
                merchantReturnDays: c.returnDays,
                merchantReturnLink: new URL("/returns-exchanges/", url).href,
              }
            : undefined,
      }}
    />
  );
}
export function Crumbs({ rows }: { rows: string[][] }) {
  return (
    <Schema
      value={{
        "@type": "BreadcrumbList",
        itemListElement: [["Home", "/"], ...rows].map(([name, path], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: new URL(path, url).href,
        })),
      }}
    />
  );
}
export function VariantSchema({ p }: { p: Product }) {
  const brand = { "@type": "Brand", name: "YourTracksuit" };
  return (
    <Schema
      value={{
        "@type": "ProductGroup",
        brand,
        productGroupID: p.slug,
        name: p.name,
        description: p.description,
        material: p.fabric,
        aggregateRating: p.rating
          ? {
              "@type": "AggregateRating",
              ratingValue: Number(p.rating.average.toFixed(2)),
              reviewCount: p.rating.count,
            }
          : undefined,
        variesBy: ["https://schema.org/color", "https://schema.org/size"],
        hasVariant: colors(p).flatMap((t) =>
          p.sizes.map((size) => {
            const page = new URL(productPath(p, t.id, size), url).href;
            return {
              "@type": "Product",
              name: [p.name, t.color, size].join(" · "),
              sku: sku(p, t.id, size),
              brand,
              description: p.description,
              image: t.gallery.map((x) => new URL(x, url).href),
              color: t.color,
              size,
              url: page,
              offers: {
                "@type": "Offer",
                price: p.price,
                priceCurrency: "USD",
                url: page,
                availability:
                  "https://schema.org/" +
                  (t.stock[size] ? "InStock" : "OutOfStock"),
              },
            };
          }),
        ),
      }}
    />
  );
}
