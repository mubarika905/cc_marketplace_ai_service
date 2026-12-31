"use client";
import { useEffect, useRef, useState } from "react";
import { OrderTools, service } from "./order-tools";
import { money } from "@/lib/shop";
import type { Order } from "@/lib/shop";
export default function Contact({ tracking = false, styleName }: { tracking?: boolean; styleName?: string }) {
  const [msg, say] = useState(""),
    [busy, set] = useState(false),
    [data, load] = useState<{ order: Order; access: string }>(),
    started = useRef(false);
  useEffect(() => {
    const token = new URLSearchParams(location.hash.slice(1)).get("track");
    if (!tracking || !token || started.current) return;
    started.current = true;
    history.replaceState(null, "", "/track/");
    set(true);
    service({ action: "open", token })
      .then(load)
      .catch((e) => say(e.message))
      .finally(() => set(false));
  }, []);
  if (data) {
    const o = data.order;
    return (
      <div className="account">
        <h1>Your order</h1>
        <strong>
          {o.code} · {money(o.total / 100)}
        </strong>
        <p>
          {o.status} · {o.fulfillment}
        </p>
        {o.items.map((l) => (
          <p key={l.slug + l.size + l.color}>
            {l.name} · {l.color} · {l.size} × {l.qty}
          </p>
        ))}
        <OrderTools order={o} access={data.access} />
      </div>
    );
  }
  return (
    <div className="account">
      {styleName ? <h2>Request a custom quote</h2> : <h1>{tracking ? "Track your order" : "Contact us"}</h1>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          set(true);
          try {
            const r = await service({
              ...Object.fromEntries(new FormData(f)),
              action: tracking ? "track" : "contact",
            });
            say(r.message);
            f.reset();
          } catch (err) {
            say((err as Error).message);
          } finally {
            set(false);
          }
        }}
      >
        <label>
          {tracking ? "Order number" : "Your name"}
          <input
            name={tracking ? "code" : "name"}
            required
            maxLength={tracking ? 35 : 90}
          />
        </label>
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        {!tracking && (
          <label>
            Message
            <textarea
              rows={5}
              name="message"
              defaultValue={styleName ? "Custom request for " + styleName + "\nQuantity and sizes: \nDesign and placement: \nNeeded by: " : ""}
              required
              minLength={5}
              maxLength={2500}
            />
          </label>
        )}
        <button className="btn dark" disabled={busy}>
          {tracking ? "Email my tracking link" : styleName ? "Send quote request" : "Send message"}
        </button>
      </form>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
