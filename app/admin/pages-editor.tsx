import { useState, useEffect } from "react";
import { info, type Topic } from "@/lib/info";
import type { Api } from "@/lib/modules";
import type { Config } from "@/lib/commerce";
type Copy = Pick<Config, Topic | "effective">;
export default function PagesEditor({
  api,
  cfg,
  refresh,
}: {
  api: Api;
  cfg: Config;
  refresh: () => Promise<void>;
}) {
  const [body, B] = useState<Copy>({
      about: cfg.about || info.about[2],
      shipping: cfg.shipping || info.shipping[2],
      returns: cfg.returns || info.returns[2],
      privacy: cfg.privacy || info.privacy[2],
      effective: cfg.effective,
    }),
    [list, L] = useState<{ state: string; time: string; body: Copy }[]>([]),
    [msg, M] = useState("");
  async function load() {
    try {
      L(await api({ action: "desk", op: "versions" }));
    } catch (e) {
      M(String(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function save(publish: boolean) {
    try {
      if (publish) {
        await api({ action: "settings", config: { ...cfg, ...body } });
        await refresh();
      } else await api({ action: "desk", op: "draft", body });
      M(publish ? "Published" : "Draft saved");
      await load();
    } catch (e) {
      M(String(e));
    }
  }
  return (
    <div className="controls work">
      <section className="card">
        <h2>Store pages</h2>
        <label>
          Effective date (display only)
          <input
            type="date"
            value={body.effective}
            onChange={(e) => B({ ...body, effective: e.target.value })}
          />
        </label>
        {(Object.keys(info) as Topic[]).map((k) => (
          <div key={k}>
            <label>
              {info[k][0]}
              <textarea
                rows={7}
                maxLength={5000}
                value={body[k]}
                onChange={(e) => B({ ...body, [k]: e.target.value })}
              />
            </label>
            <details>
              <summary>Preview copy</summary>
              <p style={{ whiteSpace: "pre-line" }}>{body[k] || info[k][2]}</p>
            </details>
          </div>
        ))}
        <p>
          Confirm shipping, return and data practices before publishing. Manage
          fees and estimates in Delivery.
        </p>
        <button onClick={() => save(false)}>Save draft</button>
        <button className="primary" onClick={() => save(true)}>
          Publish pages
        </button>
        <p>{msg}</p>
        <details>
          <summary>Version history</summary>
          {list.map((v) => (
            <button key={v.time} onClick={() => B(v.body)}>
              {v.state} · {new Date(v.time).toLocaleString()} · Load
            </button>
          ))}
        </details>
      </section>
    </div>
  );
}
