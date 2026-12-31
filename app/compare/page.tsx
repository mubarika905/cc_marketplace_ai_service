import Paper from "../paper";
import { products } from "@/lib/server";
import { settings } from "@/lib/config";
import { Compare } from "../fit";
export const metadata = {
  title: "Compare fleece clothing",
  description:
    "Compare up to four fleece styles by price, fabric, fit, sizing and availability before choosing your next layer.",
  alternates: { canonical: "/compare/" },
  robots: { index: false },
};
export default async function Page() {
  const cfg = await settings();
  return (
    <Paper>
      <h1>Compare styles</h1>
      <Compare
        catalog={await products()}
        show={cfg.compareFields}
        styles={cfg.bulkOn ? cfg.bulkStyles : "disabled"}
      />
    </Paper>
  );
}
