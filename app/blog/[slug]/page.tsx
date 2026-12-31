import { published } from "@/lib/library";
import { names } from "@/lib/content";
import { settings } from "@/lib/config";
import { products, url } from "@/lib/server";
import { relatedLinks } from "@/lib/commerce";
import Paper from "../../paper";
import { notFound } from "next/navigation";
type Props = { params: Promise<{ slug: string }> };
async function find(props: Props) {
  const { slug } = await props.params;
  const g = (await published()).find(
    (e) => e.kind === "blog" && e.slug === slug,
  );
  if (!g) notFound();
  return g;
}
export async function generateMetadata(props: Props) {
  const g = await find(props);
  return {
    title: g.title,
    description: g.body.slice(0, 158),
    alternates: { canonical: "/blog/" + g.slug + "/" },
    openGraph: { type: "article", images: [g.image || "/campaign.webp"] },
  };
}
export default async function Guide(props: Props) {
  const g = await find(props),
    entries = await published(),
    cats = names(entries),
    catalog = await products(),
    matched = catalog.filter((p) => p.category === g.related),
    links = relatedLinks(catalog, g.related).flatMap(([slug]) =>
      entries.filter((e) => e.kind === "landing" && e.slug === slug),
    ),
    others = entries.filter(
      (e) => e.related === g.related && e.kind === "blog",
    ),
    i = others.indexOf(g),
    next = [...others.slice(i + 1), ...others.slice(0, i)].slice(0, 3),
    here = new URL("/blog/" + g.slug + "/", url).href;
  const graph = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: g.title,
      mainEntityOfPage: here,
      image: new URL(g.image || "/campaign.webp", url).href,
      author: { "@type": "Organization", name: "YourTracksuit", url },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Fleece guides", new URL("/blog/", url).href],
        [g.title, here],
      ].map(([name, item], index) => ({
        "@type": "ListItem",
        position: index + 1,
        name,
        item,
      })),
    },
  ];
  return (
    <Paper>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(graph).replaceAll("<", "\\u003c"),
        }}
      />
      <div className="story">
        <a className="under" href="/blog/">
          All fleece guides
        </a>
        <h1>{g.title}</h1>
        {g.image && <img src={g.image} alt="" fetchPriority="high" />}
        {g.body.split(/\n\n+/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {matched.length && cats[g.related] ? (
          <a className="btn dark" href={"/" + g.related + "/"}>
            Shop {cats[g.related]}
          </a>
        ) : (
          <a className="btn dark" href="/shop/">
            Shop all
          </a>
        )}
        {(await settings()).linksOn && (
          <aside style={{ display: "grid", gap: 16, marginTop: 40 }}>
            {g.slug.startsWith("custom-") && matched.length > 0 && (
              <a className="under" href={"/custom/" + matched[0].slug + "/"}>
                Customize {matched[0].name}
              </a>
            )}
            {[...links, ...next].map((e) => (
              <a
                key={e.kind + e.slug}
                href={(e.kind === "blog" ? "/blog/" : "/") + e.slug + "/"}
              >
                {e.title} →
              </a>
            ))}
            {matched.slice(0, 2).map((p) => (
              <a key={p.slug} href={"/products/" + p.slug + "/"}>
                View {p.name} →
              </a>
            ))}
          </aside>
        )}
      </div>
    </Paper>
  );
}
