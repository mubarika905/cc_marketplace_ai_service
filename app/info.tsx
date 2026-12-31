import { settings } from "@/lib/config";
import { deliveryText, returnText } from "@/lib/merchandise";
import { info, type Topic } from "@/lib/info";
import { live } from "@/lib/server";
import Paper from "./paper";
export default async function Info({ topic }: { topic: Topic }) {
  const s = await settings();
  return (
    <Paper>
      <article className="story">
        <h1>{info[topic][0]}</h1>
        {topic === "about" ? (
          <img src="/campaign.webp" alt="YourTracksuit fleece collection" />
        ) : (
          <>
            {!live && <p>Store preview · No payments or shipments.</p>}
            {s.effective && <p>Effective {s.effective}</p>}
          </>
        )}
        {topic === "shipping" && <p>{deliveryText(s)}</p>}
        {topic === "returns" && !!(s.returnDays || s.returnFee) && (
          <p>{returnText(s)}</p>
        )}
        {(s[topic] || info[topic][2])
          .split(/\n+/)
          .filter(Boolean)
          .map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        <a className="under" href="/help/contact/">
          Contact us
        </a>{" "}
        · <a href="/shop/">Shop fleece</a>
      </article>
    </Paper>
  );
}
