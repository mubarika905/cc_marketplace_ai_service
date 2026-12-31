import { settings, redirects } from "@/lib/config";
import { landings, selectLanding, publicConfig } from "@/lib/commerce";
import { permanentRedirect } from "next/navigation";
import { Crumbs,Schema } from "../seo";
import Store from "../store";
import { live, preview,url } from "@/lib/server";
import { storefrontProducts as products } from "@/lib/reviews";
import { intro } from "@/lib/merchandise";
import { pages, itemsFor } from "@/lib/shop";
import { published,storeEntries } from "@/lib/library";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ collection: string }> };
export async function generateMetadata({ params }: Props) {
  const { collection } = await params;
  const entry = (await published()).find(
    (e) => ["category", "landing"].includes(e.kind) && e.slug === collection,
  );
  const landing = Object.hasOwn(landings, collection)
    ? landings[collection]
    : null;
  const catalog = await products();
  const empty = !(
    landing ? selectLanding(catalog, collection) : itemsFor(catalog, collection)
  ).length;
  return {
    title: entry?.title || pages[collection],
    description: entry?.body.slice(0, 160) || intro[collection],
    ...(empty
      ? {
          robots: {
            index: false,
            follow: !preview && process.env.ALLOW_INDEXING === "true",
          },
        }
      : {}),
    alternates: { canonical: "/" + collection + "/" },
  };
}
export default async function Collection({ params }: Props) {
  const { collection } = await params;
  const entries = await published();
  const config = await settings(),
    rules = redirects(config.redirects),
    catalog = await products();
  if (Object.hasOwn(rules, collection))
    permanentRedirect("/" + rules[collection] + "/");
  const landing = Object.hasOwn(landings, collection)
    ? landings[collection]
    : null;
  if (
    landing &&
    (!entries.some((e) => e.kind === "landing" && e.slug === collection) ||
      !selectLanding(catalog, collection).length)
  )
    notFound();
  if (
    !landing &&
    !["men", "women", "shop"].includes(collection) &&
    !entries.some((e) => e.kind === "category" && e.slug === collection)
  )
    notFound();
  return (
    <>
      <Schema value={{"@type":"ItemList",itemListElement:(landing?selectLanding(catalog,collection):itemsFor(catalog,collection)).map((p,i)=>({"@type":"ListItem",position:i+1,name:p.name,url:new URL("/products/"+p.slug+"/",url).href}))}}/>
      <Crumbs
        rows={[
          ...(landing
            ? [
                [
                  entries.find(
                    (e) => e.kind === "category" && e.slug === landing[1],
                  )?.title || pages[landing[1]],
                  "/" + landing[1] + "/",
                ],
              ]
            : []),
          [
            entries.find(
              (e) =>
                ["category", "landing"].includes(e.kind) &&
                e.slug === collection,
            )?.title || pages[collection],
            "/" + collection + "/",
          ],
        ]}
      />
      <Store
        config={publicConfig(config)}
        page={collection}
        entries={storeEntries(entries,collection,landing?.[1]||collection)}
        catalog={catalog}
        live={live}
        preview={preview}
      />
    </>
  );
}
