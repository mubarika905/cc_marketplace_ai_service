import Paper from "../paper";
import { products } from "@/lib/server";
import { settings } from "@/lib/config";
import { Finder } from "../fit";
export const metadata = {
  title: "Fleece clothing size guide and fit finder",
  description:
    "Compare body measurements in inches or centimeters and check fleece sizing for a regular or relaxed fit.",
  alternates: { canonical: "/size-guide/" },
};
export default async function Page() {
  return (
    <Paper>
      <h1>Find your size</h1>
      <Finder catalog={await products()} raw={(await settings()).fitCharts} />
    </Paper>
  );
}
