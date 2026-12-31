import { settings } from "@/lib/config";
import { live, products, url } from "@/lib/server";
import { colors, sku } from "@/lib/commerce";
import { productPath } from "@/lib/merchandise";
const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export async function GET() {
  const config = await settings();
  if (!config.shoppingOn) return new Response(null, { status: 404 });
  const data = await products();
  const entries = data.flatMap((p) =>
    colors(p).flatMap((t) =>
      p.sizes.map((size) => {
        const fields = {
          id: sku(p, t.id, size),
          item_group_id: p.slug,
          title: p.name + " · " + t.color + " · " + size,
          description: p.description,
          brand: "YourTracksuit",
          condition: "new",
          google_product_category: "Apparel & Accessories > Clothing",
          product_type: p.category,
          custom_label_0: config.shoppingLabel.trim().slice(0, 100),
          gender: p.gender.toLowerCase() === "men" ? "male" : "female",
          age_group: "adult",
          size,
          size_system: "US",
          color: t.color,
          material: p.fabric,
          availability: t.stock[size] ? "in_stock" : "out_of_stock",
          link: new URL(productPath(p, t.id, size), url).href,
          image_link: new URL(t.gallery[0], url).href,
          price: (p.regular || p.price).toFixed(2) + " USD",
          sale_price: p.sale ? p.price.toFixed(2) + " USD" : undefined,
          mpn: sku(p, t.id, size),
        };
        return (
          "<item>" +
          Object.entries(fields)
            .filter(([, v]) => v)
            .map(([k, v]) => "<g:" + k + ">" + esc(v!) + "</g:" + k + ">")
            .join("") +
          t.gallery
            .slice(1, 11)
            .map(
              (src) =>
                "<g:additional_image_link>" +
                esc(new URL(src, url).href) +
                "</g:additional_image_link>",
            )
            .join("") +
          "</item>"
        );
      }),
    ),
  );
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>YourTracksuit' +
      (live ? "" : " demo") +
      "</title><link>" +
      esc(url) +
      "</link><description>US fleece collection</description>" +
      entries.join("") +
      "</channel></rss>",
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "no-store",
      },
    },
  );
}
