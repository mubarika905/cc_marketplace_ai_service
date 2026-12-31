"use client";
import { useEffect, useState } from "react";
import type { Api, RecordRow } from "@/lib/modules";
export const groups = [
  "Products",
  "Inventory",
  "Orders",
  "Customers",
  "Content",
  "Quotations",
  "Chat",
];
export function Records({
  api,
  initial,
  go,
}: {
  api: Api;
  initial: string;
  go: (s: string) => void;
}) {
  const params = new URLSearchParams(location.search);
  const [group, G] = useState(params.get("records") || initial),
    [q, Q] = useState(""),
    [state, S] = useState(""),
    [page, P] = useState(Math.max(1, Number(params.get("page")) || 1)),
    [size, N] = useState(10),
    [sort, T] = useState("Newest"),
    [start, A] = useState(""),
    [end, B] = useState(""),
    [tick, R] = useState(0),
    [error, E] = useState(""),
    [data, D] = useState<{
      items: RecordRow[];
      total: number;
      states: string[];
      mute: string[];
      unread: number;
    }>(),
    [profile, F] = useState<{
      note: string;
      history: {
        code?: string;
        status: string;
        total: number;
        earned?: number;
        pointsUsed?: number;
        shipping?: { address?: Record<string, string> };
      }[];
      verified: boolean;
      shopper: { saved: string[]; points: number };
      spent: number;
    }>(),
    [focus, H] = useState("");
  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      api<NonNullable<typeof data>>({
        action: "desk",
        group,
        q,
        state,
        page,
        size,
        sort,
        start,
        end,
      })
        .then((d) => {
          if (active) {
            D(d);
            history.replaceState(
              null,
              "",
              "?records=" + encodeURIComponent(group) + "&page=" + page,
            );
          }
        })
        .catch((e) => E(e.message));
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [group, q, state, page, size, sort, start, end, tick]);
  async function run(op: string, id = "", value = "") {
    try {
      E("");
      const result = await api<NonNullable<typeof profile>>({
        action: "desk",
        op,
        id,
        value,
      });
      if (op === "profile") {
        H(id);
        F(result);
      } else {
        F(undefined);
        R(tick + 1);
        E("Saved");
      }
    } catch (e) {
      E(String(e));
    }
  }
  return (
    <div className="controls work">
      <section className="card">
        <h2>
          {group} · {data?.total || 0}
        </h2>
        <div className="flow deskFilters" onChange={() => P(1)}>
          <select
            aria-label="Module"
            value={group}
            onChange={(e) => {
              G(e.target.value);
              S("");
              F(undefined);
            }}
          >
            {["All", ...groups, "Notifications"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <input
            type="search"
            placeholder="Search name, SKU, email, category…"
            value={q}
            maxLength={150}
            onChange={(e) => Q(e.target.value)}
          />
          <select
            aria-label="Status"
            value={state}
            onChange={(e) => S(e.target.value)}
          >
            <option value="">Any status</option>
            {data?.states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Sort"
            value={sort}
            onChange={(e) => T(e.target.value)}
          >
            {["Newest", "Name", "Amount"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => A(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={end}
              onChange={(e) => B(e.target.value)}
            />
          </label>
          <button
            onClick={() => {
              Q("");
              A("");
              B("");
              S("");
              P(1);
            }}
          >
            Clear
          </button>
        </div>
        {group === "Notifications" && data && (
          <>
            <button onClick={() => run("read")}>
              Mark all read ({data.unread})
            </button>
            <details>
              <summary>Alert preferences</summary>
              {groups.map((g) => (
                <label key={g}>
                  <input
                    type="checkbox"
                    checked={!data.mute.includes(g)}
                    onChange={(e) =>
                      run(
                        "mute",
                        "",
                        (e.target.checked
                          ? data.mute.filter((k) => k !== g)
                          : [...data.mute, g]
                        ).join(","),
                      )
                    }
                  />
                  {g}
                </label>
              ))}
            </details>
          </>
        )}
        {group === "Customers" && data && (
          <a
            download="customers.csv"
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent(
                data.items
                  .map((r) =>
                    [r.title, r.detail, r.state]
                      .map((v) => "\"'" + v.replaceAll('"', '""') + '"')
                      .join(","),
                  )
                  .join("\n"),
              )
            }
          >
            Export current page
          </a>
        )}
        {error && <p role="status">{error}</p>}
        {data?.items.map((r) => (
          <article key={r.group + r.id}>
            <div>
              <small>
                {r.group} · {r.state} {r.date?.slice(0, 10)}
              </small>
              <h3>{r.title}</h3>
              {r.detail}
            </div>
            {r.group === "Customers" && (
              <>
                <button onClick={() => run("profile", r.id)}>
                  Profile & history
                </button>
                {focus === r.id && profile && (
                  <div>
                    <textarea
                      aria-label="Private notes"
                      value={profile.note}
                      onChange={(e) => F({ ...profile, note: e.target.value })}
                    />
                    <p>
                      {profile.verified ? "Verified" : "Unverified"} · Net
                      spending ${(profile.spent / 100).toFixed(2)} ·{" "}
                      {profile.shopper.points} points
                    </p>
                    <p>
                      Wishlist · {profile.shopper.saved.join(", ") || "Empty"}
                    </p>
                    {profile.history.map((h, i) => (
                      <p key={i}>
                        {h.code || "Order"} · {h.status} · $
                        {(h.total / 100).toFixed(2)} · {h.earned || 0} earned ·{" "}
                        {h.pointsUsed || 0} redeemed
                        <br />
                        {Object.values(h.shipping?.address || {})
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    ))}
                    <div className="flow">
                      <button onClick={() => run("note", r.id, profile.note)}>
                        Save note
                      </button>
                      <button onClick={() => run("revoke", r.id)}>
                        Revoke sessions
                      </button>
                      <button onClick={() => run("reset", r.id)}>
                        Send password reset
                      </button>
                      <button
                        onClick={() => {
                          const v = prompt(
                            "Remove profile permanently? Order history remains. Type the email to confirm.",
                          );
                          if (v) run("erase", r.id, v);
                        }}
                      >
                        Anonymize profile
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            <button
              onClick={() =>
                go(
                  r.group === "Content"
                    ? (
                        {
                          blog: "Blog",
                          faq: "FAQs",
                          category: "Categories",
                          landing: "Landing pages",
                        } as Record<string, string>
                      )[r.id.split("/")[0]]
                    : r.group,
                )
              }
            >
              Manage {r.group}
            </button>
          </article>
        ))}
        <div className="flow">
          <button disabled={page <= 1} onClick={() => P(page - 1)}>
            Previous
          </button>
          Page {page}
          <button
            disabled={page * size >= (data?.total || 0)}
            onClick={() => P(page + 1)}
          >
            Next
          </button>
          <select
            aria-label="Page size"
            value={size}
            onChange={(e) => {
              N(+e.target.value);
              P(1);
            }}
          >
            {[10, 25, 50, 100].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      </section>
    </div>
  );
}
