import { asData } from "../quote";
import { useEffect, useState } from "react";
import type { Api } from "@/lib/modules";
import { nextSteps, type Quote } from "@/lib/trade";
export default function Quotes({ api }: { api: Api }) {
  const [q, Q] = useState(""),
    [page, P] = useState(0),
    [status, S] = useState(""),
    [list, L] = useState<Quote[]>([]),
    [msg, M] = useState(""),
    [refresh, R] = useState(0),
    [image, I] = useState("");
  useEffect(() => {
    let active = true;
    const t = setTimeout(
      () =>
        api<Quote[]>({ action: "quotes", q, status, page })
          .then((v) => {
            if (active) L(v);
          })
          .catch((e) => M(e.message)),
      300,
    );
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q, page, status, refresh]);
  return (
    <div className="controls work">
      <section className="card">
        <h2>Quotations & custom orders</h2>
        <p>
          Search by name, style, email, Wholesale or Custom. Verify payment
          separately before recording it. Share proof and delivery instructions
          in your customer reply.
        </p>
        <input
          type="search"
          placeholder="Search requests"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            P(0);
          }}
        />
        <select
          value={status}
          onChange={(e) => {
            S(e.target.value);
            P(0);
          }}
        >
          <option value="">All stages</option>
          {[...Object.keys(nextSteps), "Delivered", "Declined"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {msg && <p role="status">{msg}</p>}
        {list.slice(0, 10).map((r) => (
          <details key={r.id + r.revision}>
            <summary>
              {r.id} · {r.kind} · {r.name} · {r.status}
            </summary>
            <p>
              {r.company} · {r.email} · {r.phone}
            </p>
            <p>
              {r.address} · Due {r.deadline}
            </p>
            {r.items.map((x, i) => (
              <p key={i}>
                {x.slug} × {x.quantity} · {x.color} · {x.sizes}
              </p>
            ))}
            <p>
              {r.method} · {r.notes}
            </p>
            {r.design && (
              <details>
                <summary>Placement specifications</summary>
                <p>{r.design}</p>
              </details>
            )}
            {["Payment recorded", "Proof ready"].includes(r.status) && (
              <label>
                Share private proof with customer
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      await api({
                        action: "quotes",
                        op: "proof",
                        id: r.id,
                        revision: r.revision,
                        proof: await asData(file),
                      });
                      M("Shared proof " + r.id);
                      R(refresh + 1);
                    } catch (e) {
                      M(String(e));
                    }
                  }}
                />
              </label>
            )}
            <button
              onClick={async () => {
                try {
                  const { art } = await api<{ art: string }>({
                    action: "quotes",
                    id: r.id,
                    op: "art",
                  });
                  I(art ? r.id + art : "");
                  if (!art) M("No logo attached");
                } catch (e) {
                  M(String(e));
                }
              }}
            >
              Review logo
            </button>
            {image.startsWith(r.id) && (
              <a download={r.id + ".webp"} href={image.slice(r.id.length)}>
                <img
                  width={140}
                  alt="Download artwork"
                  src={image.slice(r.id.length)}
                />
              </a>
            )}
            <form
              key={r.revision}
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                try {
                  await api({
                    action: "quotes",
                    ...Object.fromEntries(fd),
                    total: Number(fd.get("total")),
                    id: r.id,
                    revision: r.revision,
                  });
                  M("Updated " + r.id);
                  R(refresh + 1);
                } catch (e) {
                  M(String(e));
                }
              }}
            >
              <label>
                Stage
                <select name="status" defaultValue={r.status}>
                  {[r.status, ...(nextSteps[r.status] || [])].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Final USD total
                <input
                  type="number"
                  min={0}
                  step=".01"
                  name="total"
                  defaultValue={r.total}
                />
              </label>
              <label>
                Expires (UTC)
                <input type="date" name="expires" defaultValue={r.expires} />
              </label>
              <label>
                Reply on private quote page
                <textarea name="reply" defaultValue={r.reply} />
              </label>
              <label>
                Private production notes
                <textarea name="internal" defaultValue={r.internal} />
              </label>
              <label>
                Tracking
                <input name="tracking" defaultValue={r.tracking} />
              </label>
              <button className="primary">Save request</button>
            </form>
            {r.history.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </details>
        ))}
        <button disabled={!page} onClick={() => P(page - 1)}>
          Previous
        </button>
        <button disabled={list.length < 11} onClick={() => P(page + 1)}>
          Next
        </button>
      </section>
    </div>
  );
}
