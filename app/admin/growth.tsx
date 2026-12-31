"use client";
import { useState, useEffect, type ReactNode } from "react";
import { money } from "@/lib/shop";
import type { Data } from "@/lib/admin/model";
import { bundles } from "@/lib/offers";
type Snapshot = {
  people: { _id: string; email: string; unsubscribe: string }[];
  points: { owner: string; points: number }[];
  cards: {
    _id: string;
    active: boolean;
    balance: number;
    amount: number;
    last: string;
  }[];
  alerts: { _id: string; slug: string; tone: string; size: string }[];
  carts: number;
  code?: string;
};
type Payload = Record<string, unknown>;
export function Growth({
  tab,
  data,
  api,
  busy,
  run,
  refresh,
  tell,
  msg,
}: {
  tab: string;
  data: Data;
  api: (v: Payload) => Promise<Snapshot>;
  busy: boolean;
  run: (task: () => Promise<void>) => Promise<void>;
  refresh: () => Promise<void>;
  tell: (s: string) => void;
  msg: ReactNode;
}) {
  const [s, set] = useState(data.config),
    [list, show] = useState<Snapshot>(),
    [code, reveal] = useState(""),
    [amount, price] = useState("25"),
    [a, left] = useState(""),
    [b, right] = useState(""),
    [off, discount] = useState("10");
  const pairs = bundles(s);
  useEffect(() => {
    let mounted = true;
    api({ action: "community" })
      .then((v) => {
        if (mounted) show(v);
      })
      .catch(() => {
        if (mounted) tell("Unable to load details. Refresh to retry.");
      });
    return () => {
      mounted = false;
    };
  }, [tab]);
  const reload = async () => show(await api({ action: "community" }));
  const send = (payload: Payload) =>
    run(async () => {
      const result = await api(payload);
      if (result.code) reveal(result.code);
      if (payload.action === "settings") await refresh();
      else await reload();
      tell("Saved.");
    });
  const flag = (
    k:
      | "photosOn"
      | "reviewsOn"
      | "recentOn"
      | "pairsOn"
      | "alertsOn"
      | "giftsOn"
      | "newsletterOn"
      | "remindersOn",
    name: string,
  ) => (
    <label>
      <input
        type="checkbox"
        checked={s[k]}
        onChange={(e) => set({ ...s, [k]: e.target.checked })}
      />{" "}
      {name}
    </label>
  );
  const number = (
    k: "pointsRate" | "reminderHours" | "quantityFrom" | "quantityOff",
    label: string,
    min: number,
    max: number,
  ) => (
    <label>
      {label}
      <input
        type="number"
        required
        min={min}
        max={max}
        value={s[k]}
        onChange={(e) => set({ ...s, [k]: Number(e.target.value) })}
      />
    </label>
  );
  const choose = (v: string, fn: (v: string) => void, label: string) => (
    <label>
      {label}
      <select
        style={{ width: "100%", padding: 10 }}
        value={v}
        onChange={(e) => fn(e.target.value)}
      >
        <option value="">Choose a style</option>
        {data.products.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name} · {p.color}
          </option>
        ))}
      </select>
    </label>
  );
  const title = (slug: string) =>
    data.products.find((p) => p.slug === slug)?.name || slug;
  const offers = tab === "Bundles",
    rewards = tab === "Rewards";
  const rows = list?.people.map((p) =>
    [p.email, p.unsubscribe]
      .map(
        (v) =>
          '"' + (/^[=+@-]/.test(v) ? "'" : "") + v.replaceAll('"', '""') + '"',
      )
      .join(","),
  );
  return (
    <section className="controls">
      <h1>{tab}</h1>
      {msg}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send({ action: "settings", config: s });
        }}
      >
        <fieldset disabled={busy} className="card">
          {offers ? (
            <>
              <h2>Product pairings</h2>
              {flag(
                "pairsOn",
                "Show pairs from purchase history and curated bundles",
              )}
              {flag("recentOn", "Show recently viewed products")}
              {pairs.map((row, i) => (
                <div key={i}>
                  {title(row.first)} + {title(row.second)} · {row.percent}%{" "}
                  <button
                    type="button"
                    onClick={() =>
                      set({
                        ...s,
                        bundles: s.bundles
                          .split("\n")
                          .filter((_, j) => i !== j)
                          .join("\n"),
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              {choose(a, left, "First product")}
              {choose(b, right, "Second product")}
              <label>
                Pair discount (%) · 0 for recommendation only
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={off}
                  onChange={(e) => discount(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="outline"
                disabled={
                  !a ||
                  !b ||
                  a === b ||
                  !off ||
                  +off < 0 ||
                  +off > 90 ||
                  pairs.some(
                    (p) =>
                      [p.first, p.second].includes(a) &&
                      [p.first, p.second].includes(b),
                  )
                }
                onClick={() => {
                  set({
                    ...s,
                    bundles: [s.bundles, [a, b, off].join(",")]
                      .filter(Boolean)
                      .join("\n"),
                  });
                  left("");
                  right("");
                }}
              >
                Add pair to draft
              </button>
              <h2>Quantity pricing</h2>
              {number("quantityFrom", "Minimum items in bag", 2, 100)}
              {number("quantityOff", "Discount percentage · 0 disables", 0, 90)}
              <p>
                The highest saving from a coupon, a pair offer or a quantity
                discount applies. One pair offer applies across matching sets.
              </p>
            </>
          ) : rewards ? (
            <>
              <h2>Store rewards</h2>
              {flag("giftsOn", "Accept gift cards at checkout")}
              {number(
                "pointsRate",
                "Points per $1 of eligible merchandise · 0 pauses earning",
                0,
                20,
              )}
              <p>
                100 points = $1 off. Cards and points apply after discounts. A
                minimum of $0.50 of merchandise remains payable. Full refunds
                restore redeemed credits.
              </p>
            </>
          ) : (
            <>
              <h2>Customer preferences</h2>
              <p>
                Wishlist sync is automatic for signed-in customers. Approve
                reviews and photos under Inbox.
              </p>
              {flag("reviewsOn", "Allow purchase reviews and ratings")}
              {flag("photosOn", "Accept new review photos")}
              {flag("newsletterOn", "Show newsletter signup")}
              {flag("alertsOn", "Offer size and color restock alerts")}
              {flag("remindersOn", "Offer optional bag reminders")}
              {number(
                "reminderHours",
                "Wait before sending a reminder (hours)",
                1,
                168,
              )}
              <small>
                Reminders and stock alerts are processed on the daily
                maintenance run. {list?.carts || 0} bags waiting.
              </small>
            </>
          )}
          <button className="primary">Save settings</button>
        </fieldset>
      </form>
      {rewards && (
        <>
          <div className="card">
            <h2>Issue a gift card</h2>
            <p>
              {data.demo
                ? "Demo credit works only in the demo store."
                : "Issuing a code grants real store credit."}{" "}
              Give the code directly to the recipient.
            </p>
            <label>
              Amount in USD
              <input
                type="number"
                min="1"
                max="1000"
                step="0.01"
                value={amount}
                onChange={(e) => price(e.target.value)}
              />
            </label>
            <button
              className="outline"
              disabled={busy || +amount < 1 || +amount > 1000 || !!code}
              onClick={() =>
                confirm("Issue a " + money(+amount) + " gift card?") &&
                send({ action: "issueGift", amount: Math.round(+amount * 100) })
              }
            >
              Issue gift card
            </button>
            {code && (
              <div>
                <small>Copy now. This code will only be shown once.</small>
                <code>{code}</code>{" "}
                <button onClick={() => reveal("")}>Hide</button>
              </div>
            )}
            {list?.cards.map((c) => (
              <div key={c._id}>
                •••• {c.last} · {money(c.balance / 100)} of{" "}
                {money(c.amount / 100)}{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    send({ action: "toggleGift", id: c._id, active: !c.active })
                  }
                >
                  {c.active ? "Pause" : "Reactivate"}
                </button>
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Point balances</h2>
            {list?.points.length ? (
              list.points.map((w) => (
                <div key={w.owner}>
                  {data.users.find((u) => u.id === w.owner)?.email ||
                    "Customer"}{" "}
                  · {w.points} points
                </div>
              ))
            ) : (
              <p>No balances yet.</p>
            )}
          </div>
        </>
      )}
      {!offers && !rewards && (
        <>
          <div className="card">
            <h2>Confirmed subscribers · {list?.people.length || 0}</h2>
            {!!rows?.length && (
              <a
                download="confirmed-subscribers.csv"
                href={
                  "data:text/csv;charset=utf-8," +
                  encodeURIComponent(
                    ["email,unsubscribe_url", ...rows].join("\r\n"),
                  )
                }
              >
                Export active list with unsubscribe links
              </a>
            )}
            {list?.people.map((p) => (
              <div key={p._id}>
                {p.email}{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    send({ action: "removeSubscriber", id: p._id })
                  }
                >
                  Unsubscribe
                </button>
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Restock requests · {list?.alerts.length || 0}</h2>
            {list?.alerts.map((t) => (
              <div key={t._id}>
                {title(t.slug)} ·{" "}
                {data.products
                  .find((p) => p.slug === t.slug)
                  ?.tones?.find((v) => v.id === t.tone)?.color ||
                  data.products.find((p) => p.slug === t.slug)?.color}{" "}
                · {t.size}{" "}
                <button
                  disabled={busy}
                  onClick={() => send({ action: "removeAlert", id: t._id })}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
