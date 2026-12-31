import { useState, useEffect } from "react";
import type { Api, WindowPlan } from "@/lib/modules";
type Row = {
  id: string;
  name: string;
  enabled: boolean;
  plan?: WindowPlan;
  url: string;
  size: number;
  dimensions: string;
  usage: string[];
  alt: string;
  trash: boolean;
  duplicate: boolean;
};
export default function Planner({
  api,
  calendar = false,
}: {
  api: Api;
  calendar?: boolean;
}) {
  const [rows, D] = useState<Row[]>([]),
    [q, Q] = useState(""),
    [f, F] = useState("All"),
    [msg, M] = useState(""),
    [tick, T] = useState(0),
    [marked, mark] = useState<string[]>([]),
    [page, P] = useState(0);
  useEffect(() => {
    api<Row[]>({ action: "desk", op: calendar ? "calendar" : "media" })
      .then(D)
      .catch((e) => M(e.message));
  }, [tick]);
  async function run(op: string, r: Row, form?: FormData) {
    try {
      const plan = calendar
        ? Object.fromEntries(
            ["from", "until", "saleFrom", "saleUntil"].map((k) => [
              k,
              form?.get(k) ? new Date(form.get(k) + "Z").toISOString() : "",
            ]),
          )
        : undefined;
      await api({
        action: "desk",
        op,
        id: r.id,
        plan,
        value: form?.get("alt") || "",
      });
      T((x) => x + 1);
      M("Saved. Refresh the store dashboard before editing product details.");
    } catch (e) {
      M(String(e));
    }
  }
  const list = rows
    .filter(
      (r) =>
        [r.name, r.id, r.alt, r.url]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (f === "All" ||
          (calendar
            ? f === "Scheduled"
              ? Object.values(r.plan || {}).some(Boolean)
              : !r.enabled
            : f === "Trash"
              ? r.trash
              : f === "Duplicates"
                ? r.duplicate
                : !r.usage.length && !r.trash)),
    )
    .sort((a, b) =>
      calendar ? (a.plan?.from || "z").localeCompare(b.plan?.from || "z") : 0,
    );
  return (
    <div className="controls work">
      <section className="card">
        <h2>
          {calendar ? "Publishing calendar · UTC" : "Media cleanup"} ·{" "}
          {list.length}
        </h2>
        <p>
          {calendar
            ? "Set the window first, then enable the product or publish the article in its editor. Blank dates remove limits. Sale windows use the product’s sale price."
            : "Trash hides unused assets from the picker. Originals remain recoverable. " +
              Math.round(rows.reduce((a, b) => a + (b.size || 0), 0) / 1024) +
              " KB measured."}
        </p>
        <input
          type="search"
          placeholder="Search"
          value={q}
          onChange={(e) => {
            Q(e.target.value);
            P(0);
          }}
        />
        <select
          value={f}
          onChange={(e) => {
            F(e.target.value);
            P(0);
          }}
        >
          {[
            "All",
            ...(calendar
              ? ["Scheduled", "Disabled"]
              : ["Unused", "Duplicates", "Trash"]),
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {!calendar && (
          <div className="flow">
            <button
              onClick={() =>
                mark(
                  list
                    .slice(page * 10, page * 10 + 10)
                    .filter((r) => !r.trash && !r.usage.length)
                    .map((r) => r.id),
                )
              }
            >
              Select unused on page
            </button>
            <button
              disabled={!marked.length}
              onClick={async () => {
                if (
                  !confirm(
                    "Move " +
                      marked.length +
                      " selected images to recoverable trash?",
                  )
                )
                  return;
                try {
                  for (const id of marked)
                    await api({ action: "desk", op: "trash", id });
                  M("Selected images moved to trash.");
                } catch (e) {
                  M(String(e));
                } finally {
                  mark([]);
                  T((x) => x + 1);
                }
              }}
            >
              Trash selected ({marked.length})
            </button>
          </div>
        )}
        {msg && <p role="status">{msg}</p>}
        {list.slice(page * 10, page * 10 + 10).map((r) => (
          <article key={r.id + tick}>
            {!calendar && !r.trash && !r.usage.length && (
              <label>
                <input
                  type="checkbox"
                  checked={marked.includes(r.id)}
                  onChange={(e) =>
                    mark(
                      e.target.checked
                        ? [...marked, r.id]
                        : marked.filter((i) => i !== r.id),
                    )
                  }
                />{" "}
                Select image
              </label>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  calendar ? "schedule" : "alt",
                  r,
                  new FormData(e.currentTarget),
                );
              }}
            >
              {calendar ? (
                <>
                  <strong>{r.name}</strong>
                  <p>
                    {r.id} · {r.enabled ? "Enabled" : "Disabled in editor"}
                  </p>
                  <div className="flow">
                    {(["from", "until", "saleFrom", "saleUntil"] as const)
                      .filter(
                        (k) =>
                          !r.id.startsWith("blog") || !k.startsWith("sale"),
                      )
                      .map((k) => (
                        <label key={k}>
                          {k}
                          <input
                            type="datetime-local"
                            name={k}
                            defaultValue={r.plan?.[k]?.slice(0, 16)}
                          />
                        </label>
                      ))}
                  </div>
                </>
              ) : (
                <>
                  <img src={r.url} alt={r.alt} width={100} />
                  <p>
                    {r.dimensions} · {r.size || "Unknown"} bytes ·{" "}
                    {r.usage.join(", ") || "Unused"}{" "}
                    {r.duplicate && " · Duplicate"}
                  </p>
                  <input
                    name="alt"
                    defaultValue={r.alt}
                    placeholder="Image description"
                  />
                  <button
                    type="button"
                    disabled={!r.trash && !!r.usage.length}
                    onClick={() => run(r.trash ? "restore" : "trash", r)}
                  >
                    {r.trash ? "Restore" : "Trash"}
                  </button>
                </>
              )}
              <button className="primary">Save</button>
            </form>
          </article>
        ))}
        <div className="flow">
          <button disabled={!page} onClick={() => P(page - 1)}>
            Previous
          </button>
          <button
            disabled={page * 10 + 10 >= list.length}
            onClick={() => P(page + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
