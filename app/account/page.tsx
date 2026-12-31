import Paper from "../paper";
import Form from "./form";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { url } from "@/lib/server";
export const metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function Account() {
  // Next prints 127.0.0.1 for a loopback bind. Keep cookies and checkout on one origin.
  const site = new URL(url);
  if (
    process.env.LOCAL_STORE === "1" &&
    site.hostname === "localhost" &&
    (await headers()).get("host") === "127.0.0.1:" + site.port
  )
    redirect(new URL("/account/", site).href);
  return (
    <Paper>
      <Form />
    </Paper>
  );
}
