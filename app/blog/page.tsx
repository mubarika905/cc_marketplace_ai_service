import { published } from "@/lib/library";
import { responsive } from "@/lib/responsive";
import { names } from "@/lib/content";
import Paper from "../paper";
export const metadata = {
  title: "Fleece guides for hoodies, sweatpants and matching sets",
  description:
    "Learn how to choose fleece outfits, compare fits and find your size.",
  alternates: { canonical: "/blog/" },
};
export default async function Blog() {
  const guides = (await published()).filter((e) => e.kind === "blog");
  const labels = names(await published()),
    groups = [
      ...new Set(guides.map((g) => (labels[g.related] ? g.related : "other"))),
    ];
  return (
    <Paper>
      <div className="eyeline">YourTracksuit journal</div>
      <h1>Fleece guides</h1>
      <nav
        aria-label="Guide topics"
        style={{ display: "flex", flexWrap: "wrap", gap: 18 }}
      >
        {groups.map((k) => (
          <a key={k} className="under" href={"#" + k}>
            {labels[k] || "More guides"}
          </a>
        ))}
      </nav>
      {groups.map((k) => (
        <section key={k} id={k}>
          <h2 style={{ marginTop: 40 }}>{labels[k] || "More guides"}</h2>
          <div className="guides">
            {guides
              .filter((g) => (labels[g.related] ? g.related : "other") === k)
              .map((g) => (
                <a key={g.slug} href={"/blog/" + g.slug + "/"}>
                  <img
                    src={g.image || "/campaign.webp"}
                    alt=""
                    {...responsive(g.image)}
                    decoding="async"
                    loading="lazy"
                  />
                  <h2>{g.title}</h2>
                  <span>Read guide →</span>
                </a>
              ))}
          </div>
        </section>
      ))}
      {!guides.length && (
        <a className="under" href="/shop/">
          Browse the collection
        </a>
      )}
    </Paper>
  );
}
