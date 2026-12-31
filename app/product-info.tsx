import { Star, Truck, Undo2 } from "lucide-react";
import type { Review } from "@/lib/reviews";
import type { Config } from "@/lib/commerce";
import { deliveryText, returnText } from "@/lib/merchandise";
import { money, type Product } from "@/lib/shop";

export function Rating({ p }: { p: Product }) {
  const r = p.rating;
  return r ? (
    <span
      className="rating"
      aria-label={r.average.toFixed(1) + " out of 5, " + r.count + " reviews"}
    >
      <Star size={15} fill="currentColor" />
      {r.average.toFixed(1)} ({r.count})
    </span>
  ) : null;
}
export function ReviewSection({
  reviews,
  live,
  preview,
}: {
  reviews: Review[];
  live: boolean;
  preview: boolean;
}) {
  return (
    <section className="section feedback" id="reviews">
      <div className="row">
        <h2>Customer reviews</h2>
        {!preview && (
          <a className="under" href="/account/">
            Review a purchase
          </a>
        )}
      </div>
      {reviews.length ? (
        <div className="feedbackList">
          {reviews.map((r, i) => (
            <blockquote key={i}>
              <div className="rating" aria-label={r.stars + " out of 5 stars"}>
                {Array.from({ length: 5 }, (_, n) => (
                  <Star
                    key={n}
                    size={16}
                    fill={n < r.stars ? "currentColor" : "none"}
                  />
                ))}
              </div>
              <p>{r.text}</p>
              {r.photo && (
                <a
                  href={"/api/review-photo/" + r.photo + "/"}
                  target="_blank"
                  rel="noopener"
                >
                  <img
                    src={"/api/review-photo/" + r.photo + "/"}
                    alt="Customer fit photo"
                    loading="lazy"
                    width={140}
                    style={{
                      borderRadius: 10,
                      maxWidth: "100%",
                      marginBlock: 12,
                    }}
                  />
                </a>
              )}
              <small>
                {live ? "Verified purchase" : "Demo order"} ·{" "}
                {r.fit === "True to size"
                  ? r.fit
                  : "Runs " + r.fit.toLowerCase()}
              </small>
            </blockquote>
          ))}
        </div>
      ) : (
        <p>No reviews yet.</p>
      )}
      {!preview && (
        <p className="feedbackNote">
          Share your fit and sizing feedback from your order history or{" "}
          <a className="under" href="/track/">
            open a guest order
          </a>
          .
        </p>
      )}
    </section>
  );
}
export function ShippingInfo({
  config,
  live,
}: {
  config: Config;
  live: boolean;
}) {
  return (
    <div className="purchaseNotes">
      <div>
        <Truck size={18} />
        <div>
          <a href="/help/shipping/">{deliveryText(config)}</a>
          {config.expressFee > 0 && (
            <small>
              Express {money(config.expressFee)} {config.expressDelivery}
            </small>
          )}
        </div>
      </div>
      <div>
        <Undo2 size={18} />
        <a href="/help/returns/">{returnText(config)}</a>
      </div>
      {!live && (
        <small>Preview only. Demo orders are never charged or shipped.</small>
      )}
    </div>
  );
}
export function FitCare({ p }: { p: Product }) {
  const fields = [
    ["Fit", p.fit],
    ["Model", p.modelFit],
    ["Fabric", p.fabric],
    ["Weight", p.gsm ? p.gsm + " GSM" : ""],
    ["Care", p.care || "Follow the garment care label for washing and drying."],
  ];
  return (
    <details className="specs">
      <summary>Fit &amp; care</summary>
      {p.sampleSpecs && <small>Sample specifications for this preview</small>}
      <dl>
        {fields.map(([key, value]) =>
          value ? (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
    </details>
  );
}
export function SizeChart({ p }: { p: Product }) {
  const rows = p
    .chart!.trim()
    .split(/\r?\n/)
    .map((row) => row.split("|").map((c) => c.trim()));
  const table =
    rows[0].length > 1 &&
    rows.length > 1 &&
    rows.every((row) => row.length === rows[0].length);
  return (
    <div className="sizeSheet">
      <strong>{p.name}</strong>
      {p.sampleSpecs && (
        <p>
          Sample garment measurements in inches. Compare with a similar item
          laid flat. Chest and waist are full circumferences.
        </p>
      )}
      {table ? (
        <div className="measurementTableWrap">
          <table aria-label="Size measurements">
            <thead>
              <tr>
                {rows[0].map((cell, i) => (
                  <th scope="col" key={i}>
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(1).map((row, i) => (
                <tr key={i}>
                  {row.map((c, j) =>
                    j ? (
                      <td key={j} data-label={rows[0][j]}>{c}</td>
                    ) : (
                      <th scope="row" key={j}>
                        {c}
                      </th>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="measure">{p.chart}</div>
      )}
      {p.modelFit && <p>{p.modelFit}</p>}
      <a className="under" href="/help/contact/">
        Ask about sizing
      </a>
    </div>
  );
}
