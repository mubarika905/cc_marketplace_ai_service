"use client";
import { useState } from "react";
import type { Order } from "@/lib/shop";
import { carrierLink } from "@/lib/commerce";
import { money } from "@/lib/shop";
export async function service(input: object) {
  const r = await fetch("/api/service/", {
    method: "POST",
    headers:
      input instanceof FormData
        ? { "x-fts-review": "1" }
        : { "Content-Type": "application/json" },
    body: input instanceof FormData ? input : JSON.stringify(input),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export function OrderTools({
  order: o,
  access,
}: {
  order: Order;
  access?: string;
}) {
  const [message, say] = useState(""),
    [sent, set] = useState(false);
  const link = carrierLink(o.carrier || "", o.tracking || "");
  return (
    <>
      {o.tracking &&
        (link ? (
          <a href={link} className="under" target="_blank" rel="noreferrer">
            Track {o.carrier} · {o.tracking}
          </a>
        ) : (
          <p>Tracking {o.tracking}</p>
        ))}
      {!!o.refunded && <p>Refunded {money(o.refunded / 100)}</p>}
      {!!o.giftUsed && <p>Gift card applied · {money(o.giftUsed / 100)}</p>}
      {!!o.pointsUsed && <p>Points applied · {o.pointsUsed}</p>}
      {!!o.earned && !o.refunded && ["demo", "paid"].includes(o.status) && (
        <p>Points earned · {o.earned}</p>
      )}
      {o.reviewsOn !== false &&
        ["demo", "paid"].includes(o.status) &&
        Array.from(
          new Map(o.items.map((item) => [item.slug, item])).values(),
        ).map((item) => (
          <ReviewForm
            photos={o.photosOn !== false}
            key={item.slug}
            code={o.code}
            access={access}
            slug={item.slug}
            name={item.name}
          />
        ))}
      {o.request ? (
        <p>
          {o.request.kind} · {o.request.status}
        </p>
      ) : (
        !sent &&
        ["demo", "paid"].includes(o.status) && (
          <details>
            <summary>Request order help</summary>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const d = await service({
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    action: "request",
                    access,
                    code: o.code,
                  });
                  say(d.message);
                  set(true);
                } catch (err) {
                  say((err as Error).message);
                }
              }}
            >
              <label>
                Request
                <select name="kind">
                  <option>Return</option>
                  <option>Exchange</option>
                  {!["Shipped", "Delivered"].includes(o.fulfillment) && (
                    <option>Cancellation</option>
                  )}
                </select>
              </label>
              <label>
                Items, sizes and reason
                <textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                />
              </label>
              <button className="btn dark">Submit request</button>
            </form>
          </details>
        )
      )}
      {message && <p role="status">{message}</p>}
    </>
  );
}
function ReviewForm({
  code,
  slug,
  name,
  access,
  photos,
}: {
  photos: boolean;
  code: string;
  slug: string;
  name: string;
  access?: string;
}) {
  const [message, setMessage] = useState(""),
    [done, finish] = useState(false),
    [busy, wait] = useState(false);
  return (
    <details>
      <summary>Review {name}</summary>
      {!done && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            wait(true);
            try {
              const form = new FormData(e.currentTarget);
              form.set("code", code);
              form.set("slug", slug);
              if (access) form.set("access", access);
              const data = await service(form);
              setMessage(data.message);
              finish(true);
            } catch (err) {
              setMessage((err as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <label>
            Rating
            <select name="stars" required defaultValue="">
              <option value="" disabled>
                Choose stars
              </option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            How was the fit?
            <select name="fit" required defaultValue="">
              <option value="" disabled>
                Choose fit
              </option>
              <option value="Small">Runs small</option>
              <option>True to size</option>
              <option value="Large">Runs large</option>
            </select>
          </label>
          <label>
            Your public review · leave out personal details
            <textarea required name="text" minLength={5} maxLength={800} />
          </label>
          {photos && (
            <label>
              Optional public photo · 3 MB max
              <input
                type="file"
                name="photo"
                accept="image/png,image/jpeg,image/webp"
              />
            </label>
          )}
          <button disabled={busy} className="btn dark">
            Submit review
          </button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
