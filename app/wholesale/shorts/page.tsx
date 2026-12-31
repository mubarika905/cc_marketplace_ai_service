import { departments, eligible } from "@/lib/trade";
import { products } from "@/lib/server";
import { settings } from "@/lib/config";
import Paper from "../../paper";
const title = departments.shorts;
export const metadata = {
  title: title + " for US group orders",
  description:
    "Compare inseams and specify which leg should carry the design. Leave space above the hem.",
  alternates: { canonical: "/wholesale/shorts/" },
};
export default async function Collection() {
  const cfg = await settings();
  return (
    <Paper>
      <a href="/wholesale/">← Wholesale</a>
      <h1>{title}</h1>
      <p>
        Compare inseams and specify which leg should carry the design. Leave
        space above the hem.
      </p>
      <p>{cfg.bulkTiers}</p>
      <div className="guides">
        {(await products())
          .filter(
            (p) => p.category === "shorts" && eligible(p.slug, cfg.bulkStyles),
          )
          .map((p) => (
            <a key={p.slug} href={"/custom/" + p.slug + "/"}>
              <img src={p.image} alt={p.name} />
              <h2>{p.name}</h2>
            </a>
          ))}
      </div>
      <a className="btn dark" href="/bulk-order/">
        Request pricing for {cfg.bulkMin}+ pieces
      </a>
    </Paper>
  );
}
