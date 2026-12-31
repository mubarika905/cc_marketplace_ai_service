import { pathFor, info } from "@/lib/info";
import Info from "../../info";
import { settings } from "@/lib/config";
import { deliveryText, returnText } from "@/lib/merchandise";
import { policies } from "@/lib/commerce";
import { live, preview } from "@/lib/server";
import { notFound } from "next/navigation";
import Paper from "../../paper";
import Contact from "../../support";
const pages = { ...policies, contact: "Contact us" };
type Props = { params: Promise<{ topic: keyof typeof pages }> };
export async function generateMetadata({ params }: Props) {
  const { topic } = await params;
  return {
    title: pages[topic],
    description:
      topic === "contact"
        ? "Contact YourTracksuit about US orders, sizing, delivery, returns or a custom fleece design."
        : topic === "terms"
          ? "Review YourTracksuit terms of sale for clothing orders, including payment, fulfillment and customer support."
          : Object.hasOwn(info, topic)
            ? info[topic as keyof typeof info][2].split("\n")[0].slice(0, 155)
            : undefined,
    alternates: { canonical: pathFor(topic) },
  };
}
export default async function Page({ params }: Props) {
  const { topic } = await params;
  if (!Object.hasOwn(pages, topic)) notFound();
  if (Object.hasOwn(info, topic))
    return <Info topic={topic as keyof typeof info} />;
  const s = await settings();
  return (
    <Paper>
      {topic === "contact" && !preview ? (
        <Contact />
      ) : (
        <>
          <h1>{pages[topic]}</h1>
          {topic === "returns" && !!(s.returnDays || s.returnFee) && (
            <p>{returnText(s)}</p>
          )}
          {topic === "shipping" && <p>{deliveryText(s)}</p>}
          <p>
            {topic === "contact"
              ? "Contact details will be available when the store opens."
              : s[topic] ||
                (live
                  ? "Please contact us before placing an order."
                  : "This collection is in preview. Orders are not charged or shipped.")}
          </p>
        </>
      )}
      {s.email && (
        <p>
          <a href={"mailto:" + s.email}>{s.email}</a> · {s.phone}
        </p>
      )}
      <a href="/faq/" className="under">
        Frequently asked questions
      </a>
    </Paper>
  );
}
