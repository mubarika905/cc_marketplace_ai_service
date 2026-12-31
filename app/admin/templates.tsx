import { useState } from "react";
import type { Data } from "@/lib/admin/model";
import type { Api } from "@/lib/modules";
import { templates, standard, views } from "@/lib/design";
export default function Templates({
  api,
  data,
  refresh,
}: {
  api: Api;
  data: Data;
  refresh: () => Promise<void>;
}) {
  const [slug, S] = useState(data.products[0]?.slug || ""),
    [map, M] = useState(templates(data.config.mockups)),
    [msg, E] = useState("");
  const t = map[slug] || standard;
  return (
    <div className="controls work">
      <section className="card">
        <h2>Designer templates</h2>
        <p>
          Choose product photos from Images. Control eligible styles, methods
          and pricing notes in Wholesale. Coordinates are percentages of the
          preview.
        </p>
        <select value={slug} onChange={(e) => S(e.target.value)}>
          {data.products.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
        {views.map((view) => (
          <details key={view}>
            <summary>
              {view} · {t.photos[view] ? "Custom" : "Default"}
            </summary>
            <button
              onClick={() =>
                M({
                  ...map,
                  [slug]: { ...t, photos: { ...t.photos, [view]: "" } },
                })
              }
            >
              Reset
            </button>
            <div className="assets">
              {data.media.map((src) => (
                <button
                  key={src}
                  onClick={() =>
                    M({
                      ...map,
                      [slug]: { ...t, photos: { ...t.photos, [view]: src } },
                    })
                  }
                >
                  <img src={src} alt={"Use for " + view} />
                </button>
              ))}
            </div>
          </details>
        ))}
        {(["width", "height", "top", "left"] as const).map((k) => (
          <label key={k}>
            {k} · {t[k]}%
            <input
              type="range"
              min={k === "width" || k === "height" ? 5 : 0}
              max={100}
              value={t[k]}
              onChange={(e) =>
                M({ ...map, [slug]: { ...t, [k]: Number(e.target.value) } })
              }
            />
          </label>
        ))}
        <div
          style={{ position: "relative", maxWidth: 280, aspectRatio: "4/5" }}
        >
          <img
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
            src={
              t.photos.Front ||
              data.products.find((x) => x.slug === slug)?.image
            }
            alt="Preview"
          />
          <div
            style={{
              position: "absolute",
              border: "2px dashed orange",
              left: t.left + "%",
              top: t.top + "%",
              height: t.height + "%",
              width: t.width + "%",
            }}
          />
        </div>
        <button
          className="primary"
          disabled={!slug}
          onClick={async () => {
            try {
              await api({
                action: "settings",
                config: { ...data.config, mockups: JSON.stringify(map) },
              });
              await refresh();
              E("Saved");
            } catch (e) {
              E(String(e));
            }
          }}
        >
          Save templates
        </button>
        <p>{msg}</p>
      </section>
    </div>
  );
}
