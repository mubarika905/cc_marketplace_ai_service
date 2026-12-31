"use client";
import { useState, useEffect } from "react";
import type { Product, Line } from "@/lib/shop";
import { parseCart } from "@/lib/shop";
import { eligible } from "@/lib/trade";
import { inStock } from "@/lib/merchandise";
import { fields, selection, charts, recommend } from "@/lib/fit";
function ids(): string[] {
  try {
    const a = JSON.parse(localStorage.getItem("compare") || "[]");
    return Array.isArray(a) ? a.slice(0, 4) : [];
  } catch {
    return [];
  }
}
function choose(slug: string) {
  const a = selection(ids(), slug);
  localStorage.setItem("compare", JSON.stringify(a));
  window.dispatchEvent(new Event("compare"));
  return a;
}
export function CompareButton({ slug }: { slug: string }) {
  const [on, O] = useState(false);
  useEffect(() => {
    const sync = () => O(ids().includes(slug));
    sync();
    window.addEventListener("compare", sync);
    return () => window.removeEventListener("compare", sync);
  }, [slug]);
  return (
    <button
      className="under compareOpt"
      aria-pressed={on}
      onClick={() => {
        if (!on && ids().length >= 4)
          return alert("Compare up to four styles. Remove a style first.");
        choose(slug);
      }}
    >
      {on ? "✓ Comparing" : "+ Compare"}
    </button>
  );
}
export function CompareBar() {
  const [n, N] = useState(0);
  useEffect(() => {
    const sync = () => N(ids().length);
    sync();
    window.addEventListener("compare", sync);
    return () => window.removeEventListener("compare", sync);
  }, []);
  return n ? (
    <a className="extraButton compareBar" href="/compare/">
      Compare ({n}/4)
    </a>
  ) : null;
}
export function Compare({
  catalog,
  show,
  styles,
}: {
  catalog: Product[];
  show: string;
  styles: string;
}) {
  const [slugs, S] = useState<string[]>([]),
    [msg, M] = useState("");
  useEffect(() => S(ids()), []);
  const list = catalog.filter((p) => slugs.includes(p.slug));
  function add(p: Product, size: string) {
    try {
      const bag: Line[] = JSON.parse(localStorage.getItem("fts-bag") || "[]"),
        line = bag.find((l) => l.slug === p.slug && !l.tone && l.size === size);
      if (line) line.qty++;
      else bag.push({ slug: p.slug, size, qty: 1 });
      localStorage.setItem("fts-bag", JSON.stringify(parseCart(bag, catalog)));
      location.assign("/shop/?bag=1");
    } catch {
      M("Check size and available stock.");
    }
  }
  return (
    <>
      <div className="orderBox">
        <select
          value=""
          aria-label="Add style"
          disabled={slugs.length === 4}
          onChange={(e) => {
            if (e.target.value) S(choose(e.target.value));
          }}
        >
          <option value="">Add up to four styles</option>
          {catalog
            .filter((p) => !list.includes(p))
            .map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
        </select>
        <button
          onClick={() => {
            localStorage.removeItem("compare");
            S([]);
          }}
        >
          Clear comparison
        </button>
        <p>{msg}</p>
      </div>
      {!!list.length && (
        <div className="compareCards">
          {list.map((p) => {
            const values = [
              "$" + p.price,
              p.fabric,
              p.gsm ? p.gsm + " GSM" : "—",
              p.fit,
              p.sizes.join(", "),
              inStock(p) ? "In stock" : "Sold out",
              eligible(p.slug, styles) ? "Request quote" : "—",
            ];
            return (
              <article className="compareCard" key={p.slug}>
                <div className="compareCardHead">
                  <a href={"/products/" + p.slug + "/"}>
                    <img src={p.image} alt="" />
                    <strong>{p.name}</strong>
                  </a>
                  <button onClick={() => S(choose(p.slug))}>Remove</button>
                </div>
                <dl>
                  {fields.map((field, i) => {
                    if (show && !show.split(",").map((s) => s.trim()).includes(field)) return null;
                    return <div key={field}><dt>{field}</dt><dd>{values[i]}</dd></div>;
                  })}
                </dl>
                <div className="compareAdd"><span>{p.color}</span><div>{p.sizes.filter((s) => (p.stock?.[s] ?? 10) > 0).map((size) => <button key={size} onClick={() => add(p, size)}>{size}</button>)}</div></div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
export function Finder({ catalog, raw }: { catalog: Product[]; raw: string }) {
  const [slug, S] = useState(catalog[0]?.slug || ""),
    [cm, C] = useState(false),
    [values, V] = useState<number[]>([0, 0, 0, 0, 0]),
    [loose, L] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("style");
    if (p) S(p);
  }, []);
  const p = catalog.find((x) => x.slug === slug),
    custom = charts(raw, slug),
    rows = custom.length ? custom : charts(raw, p?.category || ""),
    fallback = (p?.chart || "").trim().split(/\r?\n/).map((line) => line.split("|").map((cell) => cell.trim())),
    fallbackTable = fallback.length > 1 && fallback[0].length > 1 && fallback.every((row) => row.length === fallback[0].length),
    unit = cm ? 2.54 : 1,
    fit = recommend(rows, values, loose).filter(
      (r) => p?.sizes.includes(r.size) && (p.stock?.[r.size] ?? 10) > 0,
    ),
    labels = ["Chest", "Waist", "Hip", "Inseam", "Height"];
  return (
    <div className="orderBox fitFinder">
      <div className="fitIntro">
        <span className="fitEyebrow">FIT GUIDE</span>
        <h2>Find the fit that feels right</h2>
        <p>Choose a garment, enter your body measurements, and compare them with its size chart.</p>
      </div>
      <section className="fitMeasurements" aria-label="Your measurements">
        <h3>Your measurements</h3>
      <select
        aria-label="Choose a garment"
        value={slug}
        onChange={(e) => S(e.target.value)}
      >
        {catalog.map((x) => (
          <option key={x.slug} value={x.slug}>
            {x.gender} · {x.name}
          </option>
        ))}
      </select>
      <p>
        Use a soft tape around the fullest chest and hips and your natural
        waist. Measure the inner leg from crotch to hem.
      </p>
      <button onClick={() => C(!cm)}>
        Units · {cm ? "cm" : "inches"} (switch)
      </button>
      <div className="fitFields">{labels.map((label, i) => (
        <label key={label}>
          {label}
          <input
            type="number"
            step=".1"
            min={0}
            value={values[i] ? Number((values[i] * unit).toFixed(1)) : ""}
            onChange={(e) =>
              V(values.map((v, j) => (i === j ? +e.target.value / unit : v)))
            }
          />
        </label>
      ))}</div>
      <label>
        <input
          type="checkbox"
          checked={loose}
          onChange={(e) => L(e.target.checked)}
        />{" "}
        Relaxed fit · allow one extra inch around the body
      </label>
      </section>
      <section className="fitResults" aria-label="Size recommendation and chart">
      {!rows.length ? (
        fallbackTable ? (
          <>
            <div className="fitChartHeading"><h3>Garment size chart</h3><span>Garment measurements in inches</span></div>
            <div className="fitTableWrap"><table className="fitTable">
              <thead><tr>{fallback[0].map((label, i) => <th scope="col" key={i}>{label}</th>)}</tr></thead>
              <tbody>{fallback.slice(1).map((cells, i) => <tr key={i}>{cells.map((cell, j) => j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j} data-label={fallback[0][j]}>{cell}</td>)}</tr>)}</tbody>
            </table></div>
          </>
        ) : (
          <p>{p?.chart || "No verified chart yet. Ask us about sizing."}</p>
        )
      ) : (
        <>
          <div className="fitRecommendation"><span>YOUR RECOMMENDATION</span><strong>
            {fit.length
              ? "Suggested size " +
                fit[0].size +
                (fit[1] ? " · Alternative " + fit[1].size : "")
              : "Complete the measurements or ask us for a fit check."}
          </strong></div>
          <div className="fitChartHeading"><h3>Garment size chart</h3><span>Measurements in {cm ? "cm" : "inches"}</span></div>
          <div className="fitTableWrap"><table className="fitTable">
            <thead><tr><th scope="col">Size</th>{labels.map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.size} className={fit[0]?.size === r.size ? "isSuggested" : undefined}><th scope="row">{r.size}{fit[0]?.size === r.size && <span className="fitBest">Best fit</span>}</th>{r.values.map((v, i) => <td key={i} data-label={labels[i]}>{v ? Number((v * unit).toFixed(1)) : "—"}</td>)}</tr>)}</tbody>
          </table></div>
        </>
      )}
      <a className="fitContact" href="/help/contact/">Need help choosing? Ask us about sizing <span aria-hidden="true">→</span></a>
      </section>
    </div>
  );
}
