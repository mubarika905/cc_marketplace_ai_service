"use client";

import { useState } from "react";
import { colors, type Config } from "@/lib/commerce";
import { money, type Line, type Product } from "@/lib/shop";
import { productPath, toneSizes } from "@/lib/merchandise";
import { offerPrice } from "@/lib/offers";

export function MatchingItems({
  base, matches, tone, initialSize, add, config,
}: {
  base: Product;
  matches: Product[];
  tone: string;
  initialSize: string;
  add: (lines: Line[]) => boolean;
  config: Config;
}) {
  const [slug, setSlug] = useState(matches[0].slug);
  const [baseSize, setBaseSize] = useState(initialSize);
  const [variant, setVariant] = useState("");
  const [message, setMessage] = useState("");
  const match = matches.find((p) => p.slug === slug) || matches[0];
  const baseTone = colors(base).find((t) => t.id === tone) || colors(base)[0];
  const baseSizes = toneSizes(base, baseTone);
  const variants = colors(match).flatMap((t) =>
    toneSizes(match, t).map((size) => ({ id: t.id + ":" + size, tone: t.id, size, label: t.color + " · " + size, image: t.gallery[0] })),
  );
  const selected = variants.find((v) => v.id === variant) || variants[0];
  if (!selected || !baseSizes.length) return null;
  const subtotal = base.price + match.price;
  const estimated = offerPrice(config, [
    { slug: base.slug, cents: Math.round(base.price * 100), qty: 1 },
    { slug: match.slug, cents: Math.round(match.price * 100), qty: 1 },
  ], "", false);
  return (
    <section className="matchingItems" aria-labelledby="matching-items-title">
      <h2 id="matching-items-title">Complete the look</h2>
      <div className="matchingItemsStrip">
        <img src={base.image} alt={base.name} loading="lazy" />
        <span aria-hidden="true">+</span>
        <a className="matchingItemsPhoto" href={productPath(match, selected.tone, selected.size)} aria-label={"View " + match.name + " details"}>
          <img src={selected.image} alt="" loading="lazy" />
        </a>
        <div className="matchingItemsControls">
          <label>
            Match with
            <select value={match.slug} onChange={(e) => { setSlug(e.target.value); setVariant(""); setMessage(""); }}>
              {matches.map((p) => <option key={p.slug} value={p.slug}>{p.name} · {money(p.price)}</option>)}
            </select>
          </label>
          <label>
            {base.name} size
            <select value={baseSizes.includes(baseSize) ? baseSize : ""} onChange={(e) => { setBaseSize(e.target.value); setMessage(""); }}>
              <option value="">Choose size</option>
              {baseSizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>
            {match.name} color and size
            <select value={selected.id} onChange={(e) => { setVariant(e.target.value); setMessage(""); }}>
              {variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </label>
          <a className="matchingItemsDetails" href={productPath(match, selected.tone, selected.size)}>View {match.name} details</a>
          <button className="btn dark" type="button" onClick={() => {
            if (!baseSize || !baseSizes.includes(baseSize)) return setMessage("Choose a size for " + base.name + ".");
            setMessage("");
            const added = add([
              { slug: base.slug, tone: baseTone.id, size: baseSize, qty: 1 },
              { slug: match.slug, tone: selected.tone, size: selected.size, qty: 1 },
            ]);
            if (!added) setMessage("Check available stock or bag quantity for these sizes.");
          }}>Add both · {money(subtotal)}</button>
          <small>{estimated.discount > 0 ? `Estimated offer saving: ${money(estimated.discount / 100)}. ` : ""}Subtotal shown before offers and shipping. Final total appears in bag.</small>
          {message && <p role="alert">{message}</p>}
        </div>
      </div>
    </section>
  );
}
