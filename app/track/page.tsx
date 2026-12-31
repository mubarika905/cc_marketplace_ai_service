import Paper from "../paper";
import Contact from "../support";
export const metadata = {
  title: "Track your order",
  robots: { index: false, follow: false },
};
export default function Track() {
  return (
    <Paper>
      <Contact tracking />
    </Paper>
  );
}
