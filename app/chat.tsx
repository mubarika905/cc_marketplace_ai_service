"use client";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { asData } from "./quote";
export type Message = {
  _id: string;
  body: string;
  time: string;
  by: string;
  attached?: boolean;
};
export function Transcript({
  rows,
  photo,
}: {
  rows: Message[];
  photo?: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [rows.at(-1)?._id]);
  return (
    <div className="transcript" ref={ref} aria-live="polite">
      {rows.map((m) => (
        <div key={m._id}>
          <small>
            {m.by} · {new Date(m.time).toLocaleTimeString()}
          </small>
          <div>{m.body}</div>
          {photo && m.attached && (
            <button onClick={() => photo(m._id)}>View attachment</button>
          )}
        </div>
      ))}
    </div>
  );
}
export default function Chat({
  online,
  hours,
}: {
  online: boolean;
  hours: string;
}) {
  const path = usePathname(),
    [open, O] = useState(false),
    [rows, R] = useState<Message[]>([]),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  async function post(data: object) {
    const res = await fetch("/api/chat/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const d = await res.json();
    if (!res.ok) throw Error(d.error || "Chat unavailable");
    R(d.rows);
    E("");
  }
  useEffect(() => {
    if (!open) return;
    function sync() {
      if (!document.hidden) post({}).catch((e) => E(e.message));
    }
    sync();
    const t = setInterval(sync, 6000);
    return () => clearInterval(t);
  }, [open]);
  if (path.startsWith("/admin")) return null;
  return (
    <section className="widget">
      {open ? (
        <>
          <button onClick={() => O(false)}>Close support</button>
          <strong>
            {online ? "Online" : "Leave a message"} · {hours}
          </strong>
          <Transcript rows={rows} />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              B(true);
              const form = e.currentTarget,
                fd = new FormData(form),
                f = fd.get("image") as File;
              try {
                await post({
                  ...Object.fromEntries(fd),
                  art: f.size ? await asData(f) : "",
                });
                form.reset();
              } catch (e) {
                E(String(e));
              } finally {
                B(false);
              }
            }}
          >
            <details>
              <summary>Email, order or image</summary>
              <input
                name="email"
                type="email"
                placeholder="Reply email (optional)"
              />
              <input name="order" placeholder="Order reference" />
              <input
                name="image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
              />
            </details>
            <textarea
              name="body"
              maxLength={1000}
              placeholder="How can we help?"
              required
            />
            <button disabled={busy}>Send</button>
            {error && <span role="alert">{error}</span>}
          </form>
        </>
      ) : (
        <button id="chat-launch" onClick={() => O(true)}>Chat</button>
      )}
    </section>
  );
}
