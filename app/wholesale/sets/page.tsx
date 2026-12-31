import { departments, eligible } from "@/lib/trade";
import { products } from "@/lib/server";
import { settings } from "@/lib/config";
import Paper from "../../paper";
const title = departments.sets;
export const metadata = {
  title: title + " for US group orders",
  description:
    "List top and bottom measurements for each matching set and confirm whether both pieces need decoration.",
  alternates: { canonical: "/wholesale/sets/" },
};
export default async function Collection() {
  const cfg = await settings();
  return (
    <Paper>
      <a href="/wholesale/">← Wholesale</a>
      <h1>{title}</h1>
      <p>
        List top and bottom measurements for each matching set and confirm
        whether both pieces need decoration.
      </p>
      <p>{cfg.bulkTiers}</p>
      <div className="guides">
        {(await products())
          .filter(
            (p) => p.category === "sets" && eligible(p.slug, cfg.bulkStyles),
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
