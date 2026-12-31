import { ready } from "@/lib/admin/auth";
import Dashboard from "./dashboard";
export const metadata = {
  title: "Store admin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default function Page() {
  return <Dashboard configured={ready} />;
}
