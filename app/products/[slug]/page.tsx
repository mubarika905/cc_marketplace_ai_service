import { settings } from "@/lib/config";
import { publicConfig } from "@/lib/commerce";
import { Crumbs, VariantSchema } from "../../seo";
import Store from "../../store";
import { published,storeEntries } from "@/lib/library";
import { live, preview } from "@/lib/server";
import { storefrontProducts as products, recentReviews } from "@/lib/reviews";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const p = (await products()).find((p) => p.slug === slug);
  return {
    title: p?.metaTitle || p?.name,
    description: p?.metaDescription || p?.description,
    alternates: { canonical: "/products/" + slug + "/" },
    openGraph: { title:p?.metaTitle||p?.name,description:p?.metaDescription||p?.description,url:"/products/"+slug+"/",images: p ? [{url:p.image,alt:p.alt||p.name}] : [] },
  };
}
export default async function Product({ params }: Props) {
  const { slug } = await params,
    catalog = await products(),
    p = catalog.find((x) => x.slug === slug);
  if (!p) notFound();
  const entries = await published();
  const category = entries.find((e) => e.kind === "category" && e.slug === p.category);
  return (
    <>
      <Crumbs
        rows={[
          [category?.title || "Shop all", category ? "/" + p.category + "/" : "/shop/"],
          [p.name, "/products/" + slug + "/"],
        ]}
      />
      {live && <VariantSchema p={p} />}
      <Store
        config={publicConfig(await settings())}
        page="product"
        entries={storeEntries(entries,"product",p.category)}
        slug={slug}
        reviews={await recentReviews(slug)}
        catalog={catalog}
        live={live}
        preview={preview}
      />
    </>
  );
}
