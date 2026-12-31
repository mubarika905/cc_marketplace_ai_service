import { Schema } from "../seo";
import Paper from "../paper";
import { published } from "@/lib/library";
import { names } from "@/lib/content";
export const metadata = {
  title: "Fleece sizing and care FAQs",
  description:
    "Answers about fleece shorts, hoodie sizing, matching sweat sets and garment care.",
  alternates: { canonical: "/faq/" },
};
export default async function FAQ() {
  const entries = await published(),
    cats = names(entries);
  return (
    <Paper>
      {entries.some((e) => e.kind === "faq") && (
        <Schema
          value={{
            "@type": "FAQPage",
            mainEntity: entries
              .filter((e) => e.kind === "faq")
              .map((e) => ({
                "@type": "Question",
                name: e.title,
                acceptedAnswer: { "@type": "Answer", text: e.body },
              })),
          }}
        />
      )}
      <h1>Frequently asked questions</h1>
      {entries
        .filter((e) => e.kind === "faq")
        .map((e) => (
          <details key={e.slug}>
            <summary>{e.title}</summary>
            <p>{e.body}</p>
            {cats[e.related] && (
              <a className="under" href={"/" + e.related + "/"}>
                Shop {cats[e.related]}
              </a>
            )}
          </details>
        ))}
      <p>
        <a href="/blog/" className="under">
          Explore our fleece guides
        </a>
      </p>
    </Paper>
  );
}
