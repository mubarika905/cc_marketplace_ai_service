"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { colors } from "@/lib/commerce";
import { money, type Product } from "@/lib/shop";
import { inStock, productPath, toneSizes } from "@/lib/merchandise";
import {
  cleanFilters,
  facetKeys,
  filterChoices,
  matchTone,
  readFilters,
  writeFilters,
  type Facet,
  type Filters,
} from "@/lib/filters";
import { Rating } from "./product-info";

type Save = (p: Product) => ReactNode;
function Tile({
  p,
  save,
  initialColor,
  size,
}: {
  p: Product;
  save: Save;
  initialColor: string;
  size: string;
}) {
  const [id, select] = useState(initialColor);
  const tones = colors(p),
    active = tones.find((t) => t.id === id) || tones[0];
  const sizes = toneSizes(p, active),
    available = inStock(p);
  const path = productPath(p, active.id, sizes.includes(size) ? size : "");
  return (
    <article className="productTile">
      <a href={path}>
        <div className="photo">
          <img
            src={active.gallery[0]} {...responsive(active.gallery[0])} decoding="async"
            loading="lazy"
            alt={!active.id && p.alt ? p.alt : p.name + " in " + active.color}
          />
          {!sizes.length && (
            <span className="stockFlag">
              {available ? "Color sold out" : "Sold out"}
            </span>
          )}
        </div>
        <div className="info">
          <strong>{p.name}</strong>
          <span>
            {p.sale ? <del>{money(p.regular!)} </del> : null}
            {money(p.price)}
          </span>
        </div>
      </a>
      {save(p)}<CompareButton slug={p.slug}/>
      <div className="tileColors">
        {tones.map((t) =>
          tones.length > 1 ? (
            <button
              type="button"
              key={t.id}
              aria-pressed={id === t.id}
              aria-label={t.color + " · " + p.name}
              title={t.color}
              onClick={() => select(t.id)}
            >
              <i style={{ backgroundColor: t.hex }} />
            </button>
          ) : p.hex ? (
            <i key={t.id} style={{ backgroundColor: t.hex }} />
          ) : null,
        )}
        <small>{active.color}</small>
        <Rating p={p} />
      </div>
      {sizes.length > 0 ? (
        <div className="tileSizes" aria-label="Available sizes">
          {sizes.map((s) => (
            <a
              key={s}
              aria-label={p.name + ", " + active.color + ", size " + s}
              href={productPath(p, active.id, s)}
            >
              {s}
            </a>
          ))}
        </div>
      ) : available ? (
        <small>Other colors available</small>
      ) : null}
    </article>
  );
}
export function Grid({
  products,
  save,
  filters = cleanFilters,
}: {
  products: Product[];
  save: Save;
  filters?: Filters;
}) {
  return (
    <div className="grid">
      {products.map((p) => {
        const tone = matchTone(p, filters);
        if (!tone) return null;
        const size =
          filters.size.find((s) => toneSizes(p, tone).includes(s)) || "";
        return (
          <Tile
            key={p.slug + ":" + tone.id + ":" + size}
            p={p}
            save={save}
            initialColor={tone.id}
            size={size}
          />
        );
      })}
    </div>
  );
}
const labels = {
  category: "Category",
  gender: "Shop for",
  size: "Size",
  color: "Color",
};
export function Listing({
  products,
  save,
  categories,
  featured,
}: {
  products: Product[];
  save: Save;
  categories: Record<string, string>;
  featured: string[];
}) {
  const [f, set] = useState<Filters>(cleanFilters);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function sync() {
      set(readFilters(new URLSearchParams(location.search)));
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  function update(change: Partial<Filters>) {
    const next = { ...f, ...change };
    set(next);
    const url = new URL(window.location.href);
    writeFilters(url.searchParams, next);
    history.replaceState(history.state, "", url);
  }
  function toggle(k: Facet, v: string) {
    update({
      [k]: f[k].includes(v) ? f[k].filter((a) => a !== v) : [...f[k], v],
    });
  }
  const clear = () => update({ ...cleanFilters, sort: f.sort });
  const label = (k: Facet, v: string) =>
    k === "category" ? categories[v] || v : v;
  const chips = facetKeys.flatMap((k) =>
    f[k].map((v) => ({
      key: k + ":" + v,
      text: label(k, v),
      remove: () => toggle(k, v),
    })),
  );
  if (f.stock)
    chips.push({
      key: "stock",
      text: "In stock",
      remove: () => update({ stock: false }),
    });
  if (f.min || f.max)
    chips.push({
      key: "price",
      text:
        (f.min ? money(+f.min) : "$0") + (f.max ? " – " + money(+f.max) : "+"),
      remove: () => update({ min: "", max: "" }),
    });
  const rank = (p: Product) => {
    const i = featured.indexOf(p.slug);
    return i < 0 ? featured.length : i;
  };
  const results = products
    .filter((p) => matchTone(p, f))
    .sort((a, b) =>
      f.sort
        ? (a.price - b.price) * (f.sort === "asc" ? 1 : -1)
        : Number(inStock(b)) - Number(inStock(a)) || rank(a) - rank(b),
    );
  const count = results.length + (results.length === 1 ? " style" : " styles");
  return (
    <>
      <div className="browseBar">
        <button
          className="filterToggle"
          type="button"
          onClick={() => dialog.current?.showModal()}
          aria-haspopup="dialog"
        >
          <SlidersHorizontal size={17} />
          Filters{chips.length ? " (" + chips.length + ")" : ""}
        </button>
        <small aria-live="polite">{count}</small>
        <select
          aria-label="Sort"
          value={f.sort}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="">Featured</option>
          <option value="asc">Price low to high</option>
          <option value="desc">Price high to low</option>
        </select>
      </div>
      {!!chips.length && (
        <div className="activeFilters">
          {chips.map((c) => (
            <button
              type="button"
              key={c.key}
              aria-label={"Remove " + c.text}
              onClick={c.remove}
            >
              {c.text}
              <X size={14} />
            </button>
          ))}
          <button className="under" onClick={clear}>
            Clear all
          </button>
        </div>
      )}
      <dialog
        className="filterPanel"
        ref={dialog}
        aria-label="Filter products"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <div>
          <div className="filterHeader">
            <h2>Filters</h2>
            <button
              aria-label="Close filters"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="facetBody">
            <label className="stockOnly">
              <input
                type="checkbox"
                checked={f.stock}
                onChange={(e) => update({ stock: e.target.checked })}
              />{" "}
              In stock only
            </label>
            {facetKeys.map((k) => {
              const choices = filterChoices(products, k, f);
              if (
                !choices.length ||
                (choices.length === 1 && (k === "gender" || k === "category"))
              )
                return null;
              return (
                <fieldset key={k}>
                  <legend>{labels[k]}</legend>
                  <div>
                    {choices.map(({ value, count }) => {
                      const selected = f[k].includes(value);
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          disabled={!selected && !count}
                          onClick={() => toggle(k, value)}
                        >
                          {label(k, value)} <span>({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
            <fieldset>
              <legend>Price (USD)</legend>
              <div className="priceRange">
                {(["min", "max"] as const).map((k) => (
                  <label key={k}>
                    {k === "min" ? "Minimum" : "Maximum"}
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      max="999999"
                      placeholder={k === "min" ? "0" : "Any"}
                      value={f[k]}
                      onChange={(e) => update({ [k]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              {f.min && f.max && +f.min > +f.max && (
                <p role="alert">
                  Minimum price must be at most the maximum price.
                </p>
              )}
            </fieldset>
          </div>
          <div className="facetActions">
            <button className="under" onClick={clear}>
              Clear all
            </button>
            <button
              className="btn dark"
              onClick={() => dialog.current?.close()}
            >
              Show {count}
            </button>
          </div>
        </div>
      </dialog>
      {results.length ? (
        <Grid products={results} save={save} filters={f} />
      ) : (
        <div className="emptyStyles">
          <p>
            {chips.length
              ? "No styles match these filters."
              : "No styles available."}
          </p>
          {chips.length ? (
            <button className="under" onClick={clear}>
              Clear filters
            </button>
          ) : (
            <a className="under" href="/shop/">
              View all collections
            </a>
          )}
        </div>
      )}
    </>
  );
}
import {responsive} from "@/lib/responsive";
import {CompareButton} from "./fit";
