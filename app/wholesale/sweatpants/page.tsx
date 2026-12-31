import { departments, eligible } from "@/lib/trade";
import { products } from "@/lib/server";
import { settings } from "@/lib/config";
import Paper from "../../paper";
const title = departments.sweatpants;
export const metadata = {
  title: title + " for US group orders",
  description:
    "Specify cuff shape, inseam and pocket clearance for a thigh logo. Split your quantities by waist size.",
  alternates: { canonical: "/wholesale/sweatpants/" },
};
export default async function Collection() {
  const cfg = await settings();
  return (
    <Paper>
      <a href="/wholesale/">← Wholesale</a>
      <h1>{title}</h1>
      <p>
        Specify cuff shape, inseam and pocket clearance for a thigh logo. Split
        your quantities by waist size.
      </p>
      <p>{cfg.bulkTiers}</p>
      <div className="guides">
        {(await products())
          .filter(
            (p) =>
              p.category === "sweatpants" && eligible(p.slug, cfg.bulkStyles),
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
