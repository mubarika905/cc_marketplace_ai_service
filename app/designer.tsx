"use client";
import { useState, useRef, useEffect } from "react";
import RequestForm, { asData } from "./quote";
import { views, type Face, type Template, clamp } from "@/lib/design";
import { colors } from "@/lib/commerce";
import type { Product } from "@/lib/shop";
const base = {
  text: "",
  color: "#ffffff",
  font: "sans-serif",
  x: 50,
  y: 50,
  angle: 0,
  width: 65,
};
type Layer = typeof base;
type Draft = {
  logo: string;
  layers: Partial<Record<Face, Layer>>;
  tone: number;
};
const empty: Draft = { logo: "", layers: {}, tone: 0 };
const image = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error("Image unavailable"));
    img.src = src;
  });
export default function Designer({
  p,
  t,
  methods,
  min,
  pricing,
}: {
  p: Product;
  t: Template;
  methods: string;
  min: number;
  pricing: string;
}) {
  const [history, H] = useState<Draft[]>([empty]),
    [idx, J] = useState(0),
    [face, V] = useState<Face>("Front"),
    [error, E] = useState(""),
    canvas = useRef<HTMLCanvasElement>(null),
    draft = history[idx],
    layer = draft.layers[face] || base,
    tone = colors(p)[draft.tone] || colors(p)[0],
    key = "design-" + p.slug;
  function save(next: Draft) {
    const h = [...history.slice(0, idx + 1), next].slice(-40);
    H(h);
    J(h.length - 1);
  }
  function modify(edit: Partial<Layer>) {
    save({
      ...draft,
      layers: { ...draft.layers, [face]: { ...layer, ...edit } },
    });
  }
  useEffect(() => {
    let active = true;
    async function draw() {
      const bg = await image(t.photos[face] || tone.gallery[0]),
        logo = draft.logo ? await image(draft.logo) : null;
      if (!active || !canvas.current) return;
      const c = canvas.current.getContext("2d")!,
        s = Math.min(800 / bg.width, 1000 / bg.height);
      c.fillStyle = "#f2f2ed";
      c.fillRect(0, 0, 800, 1000);
      c.drawImage(
        bg,
        (800 - bg.width * s) / 2,
        (1000 - bg.height * s) / 2,
        bg.width * s,
        bg.height * s,
      );
      c.save();
      c.beginPath();
      c.rect(8 * t.left, 10 * t.top, 8 * t.width, 10 * t.height);
      c.clip();
      c.translate(
        8 * (t.left + (t.width * layer.x) / 100),
        10 * (t.top + (t.height * layer.y) / 100),
      );
      c.rotate((layer.angle * Math.PI) / 180);
      const w = (t.width * 8 * layer.width) / 100;
      if (logo && draft.layers[face]) {
        const h = (w * logo.height) / logo.width;
        c.drawImage(logo, -w / 2, -h / 2, w, h);
      }
      c.fillStyle = layer.color;
      c.font = "bold " + Math.max(12, w / 5) + "px " + layer.font;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(
        layer.text,
        0,
        logo ? (w * logo.height) / logo.width / 2 + w / 8 : 0,
        w,
      );
      c.restore();
    }
    draw().catch(() => E("Check the image or template and try again."));
    return () => {
      active = false;
    };
  }, [draft, face, t]);
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    modify({
      x: clamp(
        Math.round(
          ((((e.clientX - b.left) / b.width) * 100 - t.left) / t.width) * 100,
        ),
        0,
        100,
      ),
      y: clamp(
        Math.round(
          ((((e.clientY - b.top) / b.height) * 100 - t.top) / t.height) * 100,
        ),
        0,
        100,
      ),
    });
  }
  return (
    <>
      <section className="studio">
        <div>
          <div className="studioTabs">
            {views.map((v) => (
              <button key={v} aria-pressed={face === v} onClick={() => V(v)}>
                {v}
              </button>
            ))}
          </div>
          <div style={{ position: "relative" }}>
            <canvas
              width={800}
              height={1000}
              ref={canvas}
              aria-label="Drag to position your artwork"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                move(e);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
              }}
            />
            <div
              style={{
                pointerEvents: "none",
                position: "absolute",
                border: "1px dashed #b98241",
                left: t.left + "%",
                top: t.top + "%",
                height: t.height + "%",
                width: t.width + "%",
              }}
            />
          </div>
          <p>
            {face} ·{" "}
            {face !== "Front" && !t.photos[face]
              ? "Placement guide on front photo. Actual view unavailable."
              : "Illustrative placement. Confirm the final proof before production."}
          </p>
        </div>
        <div className="orderBox">
          <h2>Make it yours</h2>
          <label>
            Garment color
            <select
              value={draft.tone}
              onChange={(e) => save({ ...draft, tone: +e.target.value })}
            >
              {colors(p).map((a, i) => (
                <option key={i} value={i}>
                  {a.color}
                </option>
              ))}
            </select>
          </label>
          <label>
            Logo · under 2 MB
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f)
                  try {
                    const logo = await asData(f);
                    await image(logo);
                    save({
                      ...draft,
                      logo,
                      layers: { ...draft.layers, [face]: layer },
                    });
                  } catch (err) {
                    E(String(err));
                  }
              }}
            />
          </label>
          {draft.logo && (
            <button onClick={() => save({ ...draft, logo: "" })}>
              Remove logo
            </button>
          )}
          <label>
            Personalize {face}
            <input
              maxLength={50}
              value={layer.text}
              onChange={(e) => modify({ text: e.target.value })}
            />
          </label>
          <div className="studioTabs">
            <select
              aria-label="Font"
              value={layer.font}
              onChange={(e) => modify({ font: e.target.value })}
            >
              {["sans-serif", "serif", "monospace", "cursive"].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <input
              type="color"
              aria-label="Text color"
              value={layer.color}
              onChange={(e) => modify({ color: e.target.value })}
            />
          </div>
          {(["width", "angle", "x", "y"] as const).map((k) => (
            <label key={k}>
              {k} · {layer[k]}
              <input
                type="range"
                value={layer[k]}
                min={k === "angle" ? -180 : k === "width" ? 10 : 0}
                max={k === "angle" ? 180 : 100}
                onChange={(e) => modify({ [k]: +e.target.value })}
              />
            </label>
          ))}
          <div className="studioTabs">
            <button disabled={!idx} onClick={() => J(idx - 1)}>
              Undo
            </button>
            <button
              disabled={idx === history.length - 1}
              onClick={() => J(idx + 1)}
            >
              Redo
            </button>
            <button onClick={() => save(empty)}>Reset</button>
            <button
              onClick={() => {
                try {
                  localStorage.setItem(key, JSON.stringify(draft));
                  E("Saved on this device");
                } catch {
                  E("Device storage unavailable");
                }
              }}
            >
              Save locally
            </button>
            <button
              onClick={() => {
                try {
                  const d = JSON.parse(localStorage.getItem(key) || "null");
                  if (d) save(d);
                  else E("No draft on this device");
                } catch {
                  E("Unavailable");
                }
              }}
            >
              Load
            </button>
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.download = p.slug + "-" + face + ".png";
                a.href = canvas.current!.toDataURL();
                a.click();
              }}
            >
              Download
            </button>
          </div>
          {error && <p role="status">{error}</p>}
          <p>{pricing}</p>
        </div>
      </section>
      <RequestForm
        methods={methods}
        min={min}
        styles={[{ slug: p.slug, name: p.name }]}
        design={JSON.stringify({
          color: tone.color,
          placements: draft.layers,
          area: { width: t.width, height: t.height, top: t.top, left: t.left },
        })}
        art={draft.logo}
      />
    </>
  );
}
