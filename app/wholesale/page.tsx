import { departments } from "@/lib/trade";
import { settings } from "@/lib/config";
import Paper from "../paper";
export const metadata = {
  title: "Wholesale fleece clothing and bulk orders",
  description:
    "Explore wholesale fleece hoodies, sweatpants, shirts, shorts and matching sets. Plan your size mix and request US group pricing.",
  alternates: { canonical: "/wholesale/" },
};
export default async function Wholesale() {
  const cfg = await settings();
  return (
    <Paper>
      <h1>Wholesale fleece clothing</h1>
      <p>
        Build a team order in one style or combine sizes across the collection.
        Start with {cfg.bulkMin} pieces and share your delivery goal.
      </p>
      <p>{cfg.bulkTiers}</p>
      <div className="guides">
        {Object.entries(departments).map(([k, label]) => (
          <a key={k} href={"/wholesale/" + k + "/"}>
            <h2>{label} →</h2>
          </a>
        ))}
      </div>
      <a className="btn dark" href="/bulk-order/">
        Request a bulk quote
      </a>
    </Paper>
  );
}
