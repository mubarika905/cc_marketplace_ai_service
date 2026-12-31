import { useState, useEffect } from "react";
import type { Api } from "@/lib/modules";
import { Transcript, type Message } from "../chat";
type Thread = {
  _id: string;
  name: string;
  email: string;
  order: string;
  unread: boolean;
  status: string;
};
export default function Inbox({ api, replies }: { api: Api; replies: string }) {
  const [list, L] = useState<Thread[]>([]),
    [key, K] = useState(""),
    [rows, R] = useState<Message[]>([]),
    [body, B] = useState(""),
    [q, Q] = useState(""),
    [page, P] = useState(0),
    [err, E] = useState(""),
    [image, I] = useState("");
  const active = list.find((t) => t._id === key);
  async function send(status?: string, text?: string) {
    try {
      R(await api({ action: "chat", key, status, body: text }));
      if (text) B("");
      E("");
    } catch (e) {
      E(String(e));
    }
  }
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const threads = await api<Thread[]>({ action: "chat", q, page });
        if (active) L(threads);
        if (key) {
          const messages = await api<Message[]>({ action: "chat", key });
          if (active) R(messages);
        }
      } catch (e) {
        E(String(e));
      }
    }
    void load();
    const t = setInterval(load, 6000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [q, page, key]);
  return (
    <div className="controls work">
      <section className="card">
        <h2>Customer chat</h2>
        <p>{err}</p>
        {key ? (
          <>
            <button
              onClick={() => {
                K("");
                I("");
                B("");
                R([]);
              }}
            >
              All conversations
            </button>
            <strong>
              {active?.name} · {active?.email} · {active?.order} ·{" "}
              {active?.status}
            </strong>
            <Transcript
              rows={rows}
              photo={async (photo) =>
                I(
                  (await api<{ photo: string }>({ action: "chat", key, photo }))
                    .photo,
                )
              }
            />
            {image && <img src={image} alt="Customer attachment" width={200} />}
            <select value="" onChange={(e) => B(e.target.value)}>
              <option value="">Quick reply</option>
              {replies
                .split("\n")
                .filter(Boolean)
                .map((r) => (
                  <option key={r}>{r}</option>
                ))}
            </select>
            <textarea
              maxLength={1000}
              value={body}
              onChange={(e) => B(e.target.value)}
            />
            <button
              className="primary"
              disabled={!body.trim()}
              onClick={() => send(undefined, body)}
            >
              Send
            </button>
            <div className="flow">
              {["Open", "Pending", "Resolved", "Blocked"].map((k) => (
                <button key={k} onClick={() => send(k)}>
                  {k}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <input
              placeholder="Search customer, order or status"
              value={q}
              onChange={(e) => {
                Q(e.target.value);
                P(0);
              }}
            />
            {list.slice(0, 20).map((t) => (
              <button key={t._id} onClick={() => K(t._id)}>
                {t.unread ? "● " : ""}
                {t.name} · {t.email || t._id.slice(-6)} · {t.status}
              </button>
            ))}
            <button disabled={!page} onClick={() => P(page - 1)}>
              Previous
            </button>
            <button disabled={list.length <= 20} onClick={() => P(page + 1)}>
              Next
            </button>
          </>
        )}
      </section>
    </div>
  );
}
