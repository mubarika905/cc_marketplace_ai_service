"use client";
import { useState, useEffect } from "react";
import type { Quote } from "@/lib/trade";
export function asData(file: File) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > 2000000) return reject(Error("Choose an image under 2 MB"));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error("Upload failed"));
    r.readAsDataURL(file);
  });
}
export default function RequestForm({
  styles,
  methods,
  min,
  design = "",
  art = "",
  disabled = false,
}: {
  styles: { slug: string; name: string }[];
  methods: string;
  min: number;
  design?: string;
  art?: string;
  disabled?: boolean;
}) {
  const [count, C] = useState(1),
    [msg, M] = useState(""),
    [row, R] = useState<Quote>(),
    [busy, B] = useState(false),
    [token, T] = useState("");
  async function post(data: object) {
    const res = await fetch("/api/quotes/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
      value = await res.json();
    if (!res.ok) throw Error(value.error || "Request unavailable");
    return value;
  }
  async function load(key: string, op = "read") {
    try {
      B(true);
      M("");
      if (op !== "read") {
        const message = op === "revise" ? prompt("What should we revise?") : "";
        if (message === null) return;
        await post({ token: key, op, revision: row?.revision, message });
      }
      R(await post({ token: key, op: "read" }));
      T(key);
    } catch (e) {
      M(String(e));
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    const key = location.hash.slice(1);
    if (/^[a-f0-9]{48}$/.test(key)) void load(key);
  }, []);
  if (row)
    return (
      <section className="orderBox">
        <h2>
          {row.kind} · {row.id}
        </h2>
        <strong>{row.status}</strong>
        <p>
          Bookmark this private link to track your order. Anyone with this link
          can access this request.
        </p>
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(location.href)
              .then(() => M("Private link copied"))
              .catch(() => M("Copy the URL from your browser."))
          }
        >
          Copy private link
        </button>
        {row.items.map((i, j) => (
          <p key={j}>
            {i.slug} × {i.quantity} · {i.color} · {i.sizes}
          </p>
        ))}
        <p>
          {row.method} · {row.notes}
        </p>
        {row.total > 0 && (
          <h3>
            US ${row.total.toFixed(2)} · expires {row.expires}
          </h3>
        )}
        <p style={{ whiteSpace: "pre-wrap" }}>{row.reply}</p>
        {row.proof && <img src={row.proof} alt="Artwork proof for approval" />}
        {row.tracking && <p>Tracking · {row.tracking}</p>}
        {["Quoted", "Proof ready"].includes(row.status) && (
          <>
            <button
              disabled={busy}
              onClick={() =>
                load(token, row.status === "Quoted" ? "approve" : "proof")
              }
            >
              {row.status === "Quoted" ? "Approve quote" : "Approve artwork"}
            </button>
            <button disabled={busy} onClick={() => load(token, "revise")}>
              Request revision
            </button>
          </>
        )}
        {row.history.map((v, i) => (
          <small key={i}>{v}</small>
        ))}
        <button onClick={() => load(token)}>Refresh status</button>
        <button onClick={() => print()}>Print / Save PDF</button>
        {msg && <p role="status">{msg}</p>}
      </section>
    );
  if (disabled || !styles.length)
    return <p>New requests are currently closed.</p>;
  return (
    <form
      className="orderBox"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        try {
          B(true);
          const file = fd.get("logo") as File;
          const items = Array.from({ length: count }, (_, i) => ({
            slug: fd.get("style" + i),
            quantity: Number(fd.get("qty" + i)),
            sizes: fd.get("sizes" + i),
            color: fd.get("color" + i),
          }));
          const data = await post({
            ...Object.fromEntries(fd),
            items,
            design,
            art: art || (file?.size ? await asData(file) : ""),
          });
          history.replaceState(null, "", "/bulk-order/#" + data.token);
          await load(data.token);
          window.scrollTo(0, 0);
        } catch (err) {
          M(String(err));
        } finally {
          B(false);
        }
      }}
    >
      <h2>Request a quote</h2>
      <p>
        Minimum {min} pieces. We confirm production timing and final pricing
        before payment.
      </p>
      {Array.from({ length: count }, (_, i) => (
        <fieldset key={i}>
          <legend>Style {i + 1}</legend>
          <select aria-label="Product" name={"style" + i}>
            {styles.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
          <label>
            Quantity
            <input
              type="number"
              min={1}
              max={100000}
              defaultValue={i === 0 ? min : 1}
              name={"qty" + i}
              required
            />
          </label>
          <label>
            Size breakdown
            <input placeholder="S × 4, M × 8" name={"sizes" + i} required />
          </label>
          <label>
            Colors
            <input name={"color" + i} required />
          </label>
        </fieldset>
      ))}
      {!design && (
        <div>
          <button
            type="button"
            disabled={count >= 20}
            onClick={() => C(count + 1)}
          >
            Add style
          </button>
          {count > 1 && (
            <button type="button" onClick={() => C(count - 1)}>
              Remove last
            </button>
          )}
        </div>
      )}
      <label>
        Decoration
        <select name="method">
          {methods.split(",").map((v) => (
            <option key={v}>{v.trim()}</option>
          ))}
        </select>
      </label>
      {!design && (
        <label>
          Logo (PNG, JPEG or WebP under 2 MB)
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
      )}
      {Object.entries({
        name: "Full name",
        company: "Company (optional)",
        email: "Email",
        phone: "Phone (optional)",
        address: "US shipping address",
        deadline: "Requested delivery date (optional)",
      }).map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            name={k}
            type={k === "deadline" ? "date" : k === "email" ? "email" : "text"}
            required={!label.includes("optional")}
            maxLength={200}
          />
        </label>
      ))}
      <label>
        Fabric, placement and other instructions
        <textarea name="notes" maxLength={2500} />
      </label>
      <label>
        <input type="checkbox" required /> I can authorize use of any artwork I
        submit.
      </label>
      {msg && <p role="alert">{msg}</p>}
      <button disabled={busy}>Submit request</button>
    </form>
  );
}
