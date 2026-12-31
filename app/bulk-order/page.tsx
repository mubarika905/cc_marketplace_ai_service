import { products, preview } from "@/lib/server";
import { eligible } from "@/lib/trade";
import { settings } from "@/lib/config";
import Paper from "../paper";
import RequestForm from "../quote";
export const metadata = {
  title: "Bulk fleece order request",
  description:
    "Request US bulk fleece pricing across styles, colors and sizes. Send your logo, size breakdown, preferred fabric and delivery date.",
  alternates: { canonical: "/bulk-order/" },
};
export default async function Bulk() {
  const cfg = await settings(),
    catalog = await products();
  return (
    <Paper>
      <h1>Bulk fleece orders</h1>
      <p>{cfg.bulkTiers}</p>
      <RequestForm
        disabled={preview || !cfg.bulkOn}
        styles={catalog
          .filter((p) => eligible(p.slug, cfg.bulkStyles))
          .map(({ slug, name }) => ({ slug, name }))}
        methods={cfg.methods}
        min={cfg.bulkMin}
      />
    </Paper>
  );
}
