"use client";
import { useEffect, useState } from "react";
import type { searchReport } from "@/lib/admin/search";
type Report = Awaited<ReturnType<typeof searchReport>>;
export default function SearchPanel({
  api,
}: {
  api: <T>(input: Record<string, unknown>) => Promise<T>;
}) {
  const [data, set] = useState<Report>(),
    [q, query] = useState(""),
    [filter, choose] = useState("All"),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function load(refresh = false) {
    wait(true);
    fail("");
    try {
      set(await api<Report>({ action: "searchReport", refresh }));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check your connection");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const rows =
    data?.rows.filter(
      (x) =>
        x.keyword.includes(q.toLowerCase().trim()) &&
        (filter === "All" ||
          (filter === "Uncovered" && !x.paths.length) ||
          (filter === "Outside top 10" &&
            x.current &&
            x.current.position > 10) ||
          (filter === "KD ≤ 40" && x.kd != null && x.kd <= 40)),
    ) || [];
  return (
    <div
      className="controls"
      style={{ minWidth: 0, gridTemplateColumns: "minmax(0,1fr)" }}
    >
      <section className="card">
        <h2>US search insights</h2>
        <p>
          Manage daily checks, feed and measurement in SEO. Edit target keywords
          in Categories, Blog and Landing pages.
        </p>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => load(true)}
        >
          {busy ? "Checking…" : "Run enabled checks"}
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
      {data && (
        <>
          <section className="card">
            <details>
              <summary>SEO audit · {data.conflicts.length} overlaps</summary>
              <p>
                Review shared titles, descriptions and keyword targets. A guide
                and a collection can serve different search intents. Compare
                both pages before changing a target.
              </p>
              {data.conflicts.map((r) => (
                <article key={r.label + r.value}>
                  <strong>
                    {r.label} · {r.value}
                  </strong>
                  {r.paths.map((p) => (
                    <div key={p}>
                      <a href={p} target="_blank" rel="noopener">
                        {p}
                      </a>
                    </div>
                  ))}
                </article>
              ))}
            </details>
            <h2>Keyword gaps · {rows.length}</h2>
            <p>
              US workbook estimates, December 2026. Rivals counts distinct
              domains in the recorded top three results. A dash means no
              measurement. Uncovered terms have no exact target in published
              content.
            </p>
            <details>
              <summary>
                Competitor overlap · {data.clusters.length} returning domains
              </summary>
              <p>
                These anonymous domains appeared in the top three for multiple
                terms. Select a term to compare its US demand, difficulty and
                current coverage.
              </p>
              {data.clusters.map((list, i) => (
                <div key={i}>
                  <strong>Domain {i + 1}</strong>{" "}
                  {list.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        choose("All");
                        query(term);
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              ))}
            </details>
            <p>
              Search Console · {data.sync}. Average US position over 28 days
              {data.dates.length
                ? " ending " + data.dates.join(" vs ")
                : " · awaiting samples"}
              .
            </p>
            <input
              type="search"
              aria-label="Filter keywords"
              placeholder="Find a keyword"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <select
              aria-label="Opportunity"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["All", "Uncovered", "KD ≤ 40", "Outside top 10"].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  textAlign: "left",
                  whiteSpace: "nowrap",
                  borderSpacing: "12px",
                }}
              >
                <thead>
                  <tr>
                    {[
                      "Keyword",
                      "Volume",
                      "KD",
                      "Rivals",
                      "Position",
                      "Prior",
                      "Clicks",
                      "Impressions",
                      "Targets",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.keyword}>
                      <td>{x.keyword}</td>
                      {[
                        x.volume,
                        x.kd,
                        x.domains,
                        x.current?.position,
                        x.previous,
                        x.current?.clicks,
                        x.current?.impressions,
                      ].map((v, i) => (
                        <td key={i}>{v ?? "—"}</td>
                      ))}
                      <td>
                        {x.paths.length
                          ? x.paths.map((path) => (
                              <div key={path}>
                                <a href={path} target="_blank" rel="noopener">
                                  {path}
                                </a>
                              </div>
                            ))
                          : "Uncovered"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>Link health · {data.monitored ? "Enabled" : "Off"}</h2>
            <p>
              {data.tested} of {data.total} public destinations checked · up to
              20 per run, oldest first.{" "}
              {data.last &&
                "Last check " + new Date(data.last).toLocaleString()}
            </p>
            {data.issues.map((i) => (
              <div key={i}>{i}</div>
            ))}
            {!data.issues.length && <p>No issues recorded.</p>}
          </section>
          <section className="card">
            <h2>Shopping feed</h2>
            <p>
              {data.variants} variants ·{" "}
              {data.live ? "Live checkout" : "Demo only"} · indexing{" "}
              {data.indexable ? "enabled" : "disabled"}
            </p>
            {data.feed ? (
              <>
                <a href={data.feed} target="_blank" rel="noopener">
                  {data.feed}
                </a>
                <p>
                  After launch, verify your domain and add this URL as a
                  scheduled US data source in Merchant Center. Review shipping,
                  returns and item diagnostics before campaigns.
                </p>
              </>
            ) : (
              "Feed disabled"
            )}
          </section>
          <section className="card">
            <h2>Storefront performance · 28 days</h2>
            <p>
              Optional measurement {data.measuring ? "on" : "off"} · GA4{" "}
              {data.ga ? "configured" : "off"}. Approximate 75th percentile
              after consent. Funnel counts are browser events, not confirmed
              revenue.
            </p>
            {data.metrics.map(({ name, count, p75 }, i) => (
              <div key={name}>
                <strong>{name.replaceAll("_", " ")}</strong> ·{" "}
                {i > 2
                  ? count
                  : p75 === null
                    ? "Awaiting samples"
                    : p75 +
                      (i === 2 ? "" : " ms") +
                      " · " +
                      (p75 <= [2500, 200, 0.1][i] ? "Good" : "Review") +
                      " · " +
                      count +
                      " samples"}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
