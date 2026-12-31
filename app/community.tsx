"use client";
import { useEffect, useRef, useState } from "react";
import type { Product, Line } from "@/lib/shop";
import { parseCart, money } from "@/lib/shop";
import { colors, pick, type Config } from "@/lib/commerce";
import { bundles } from "@/lib/offers";
import "./community.css";
type Profile = {
  member: boolean;
  verified: boolean;
  points: number;
  saved: string[];
  pairs: string[];
  remind: boolean;
};
const guest: Profile = {
  member: false,
  verified: false,
  points: 0,
  saved: [],
  pairs: [],
  remind: false,
};
export async function shopAction(action: string, data: object = {}) {
  const r = await fetch("/api/community/", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-FTS-Shop": "1" },
    body: JSON.stringify({ action, ...data }),
    keepalive: true,
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}
function ids(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v)
      ? v.filter((x) => typeof x === "string").slice(0, 150)
      : [];
  } catch {
    return [];
  }
}
function save(key: string, value: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export function useCommunity(
  catalog: Product[],
  slug: string | undefined,
  cfg: Config,
  preview: boolean,
  show: (items: Line[]) => void,
  open: (name: string) => void,
) {
  const [recent, showRecent] = useState<string[]>([]),
    [profile, set] = useState<Profile>(guest),
    [saved, write] = useState<string[]>([]),
    [notice, say] = useState(""),
    [pending, wait] = useState(false);
  const init = useRef(false);
  async function sync() {
    const data: Profile = await shopAction("profile", { slug });
    let wishes = ids("fts-saved");
    if (data.member) {
      if (wishes.length) {
        wishes = (await shopAction("wish", { ids: wishes })).saved;
        save("fts-saved", []);
      } else wishes = data.saved;
    }
    set(data);
    write(wishes);
    return data;
  }
  useEffect(() => {
    if (init.current) return;
    init.current = true;
    const params = new URLSearchParams(location.search);
    if (params.has("saved")) open("Saved");
    if (cfg.recentOn) {
      const earlier = ids("fts-recent").filter((id) => id !== slug);
      showRecent(earlier);
      if (slug) save("fts-recent", [slug, ...earlier].slice(0, 12));
    }
    write(ids("fts-saved"));
    if (preview) return;
    const hash = new URLSearchParams(location.hash.slice(1));
    for (const action of ["confirm", "leave"]) {
      if (hash.has(action)) {
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        shopAction(action, { token: hash.get(action) })
          .then((d) => say(d.message))
          .catch((e) => say(e.message));
      }
    }
    sync()
      .then(async (p) => {
        if (!params.has("restore")) return;
        if (!p.verified) {
          say(
            "Sign in to your verified account, then choose Restore saved bag in My account.",
          );
          return;
        }
        const { cart } = await shopAction("restore");
        if (!cart?.length) {
          say("This saved bag is no longer available.");
          return;
        }
        const valid = cart.flatMap((l: Line) => {
          try {
            return parseCart([l], catalog);
          } catch {
            return [];
          }
        });
        if (!valid.length) {
          say("These styles or sizes are no longer available.");
          return;
        }
        if (
          localStorage.getItem("fts-bag") &&
          JSON.parse(localStorage.getItem("fts-bag") || "[]").length &&
          !confirm("Replace this browser’s bag with the saved bag?")
        )
          return;
        show(valid);
        open("Bag");
        history.replaceState(history.state, "", location.pathname);
      })
      .catch(() => {});
  }, []);
  async function toggle(id: string) {
    if (pending) return;
    const remove = saved.includes(id),
      next = remove ? saved.filter((s) => s !== id) : [...saved, id];
    if (!profile.member) {
      save("fts-saved", next);
      write(next);
      return;
    }
    wait(true);
    write(next);
    try {
      write((await shopAction("wish", { ids: [id], remove })).saved);
    } catch {
      write(saved);
      say("Could not sync saved items. Please refresh.");
    } finally {
      wait(false);
    }
  }
  function saveBag(cart: Line[]) {
    if (profile.remind && cfg.remindersOn)
      shopAction("cart", { cart }).catch(() =>
        say("We couldn’t save this bag for reminders."),
      );
  }
  async function reminder(enabled: boolean, cart: Line[]) {
    try {
      await shopAction("remind", { enabled, cart });
      set({ ...profile, remind: enabled });
    } catch (e) {
      say((e as Error).message);
    }
  }
  return {
    profile,
    saved,
    toggle,
    sync,
    recent: recent
      .flatMap((id) => catalog.filter((p) => p.slug === id))
      .slice(0, 4),
    clear: () => {
      showRecent([]);
      save("fts-recent", slug ? [slug] : []);
    },
    notice,
    say,
    reminder,
    saveBag,
  };
}
export function Subscribe() {
  const [note, say] = useState(""),
    [busy, set] = useState(false);
  return (
    <section className="joinFleece">
      <div>
        <h2>Stay in the loop</h2>
        <p>
          Get YourTracksuit emails about new colors, restocks and offers.
          Unsubscribe anytime.
        </p>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          set(true);
          try {
            const r = await shopAction("subscribe", {
              email: new FormData(form).get("email"),
            });
            say(r.message);
            form.reset();
          } catch (e) {
            say((e as Error).message);
          } finally {
            set(false);
          }
        }}
      >
        <div>
          <input
            name="email"
            aria-label="Newsletter email"
            type="email"
            autoComplete="email"
            placeholder="Email address"
            required
            maxLength={254}
          />
          <button disabled={busy}>Subscribe</button>
        </div>
        {note && <p role="status">{note}</p>}
      </form>
    </section>
  );
}
export function BackInStock({
  p,
  tone,
  verified,
}: {
  p: Product;
  tone: string;
  verified: boolean;
}) {
  const missing = p.sizes.filter((size) => p.stock?.[size] === 0);
  const [note, say] = useState(""),
    [size, choose] = useState(missing[0]);
  if (!missing.length) return null;
  return (
    <details className="restock">
      <summary>Notify me when my size returns</summary>
      {verified ? (
        <>
          <p>Get one email for {p.color} in your chosen size.</p>
          <select
            aria-label="Sold out size"
            value={size}
            onChange={(e) => {
              choose(e.target.value);
              say("");
            }}
          >
            {missing.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {[false, true].map((remove) => (
            <button
              className="under"
              key={String(remove)}
              onClick={() =>
                shopAction("alert", { slug: p.slug, tone, size, remove })
                  .then((d) => say(d.message))
                  .catch((e) => say(e.message))
              }
            >
              {remove ? "Remove alert" : "Notify me"}
            </button>
          ))}
          {note && <p role="status">{note}</p>}
        </>
      ) : (
        <a href="/account/" className="under">
          Sign in and verify your email to request an alert
        </a>
      )}
    </details>
  );
}
export function Pairing({
  base,
  tone,
  size,
  catalog,
  cfg,
  profile,
  add,
}: {
  base: Product;
  tone: string;
  size: string;
  catalog: Product[];
  cfg: Config;
  profile: Profile;
  add: (lines: Line[]) => void;
}) {
  const [choice, choose] = useState(""),
    [note, say] = useState("");
  const rules = bundles(cfg).filter(
    (b) => b.first === base.slug || b.second === base.slug,
  );
  const ids = [
    ...new Set([
      ...rules.map((r) => (r.first === base.slug ? r.second : r.first)),
      ...profile.pairs,
    ]),
  ];
  const options = ids.flatMap((id) =>
    catalog.filter(
      (p) =>
        p.slug === id &&
        p.slug !== base.slug &&
        colors(p).some((t) => p.sizes.some((s) => t.stock[s] > 0)),
    ),
  );
  const p = options.find((p) => p.slug === choice) || options[0];
  if (!p || base.sizes.every((s) => base.stock?.[s] === 0)) return null;
  const rule = rules.find((r) => r.first === p.slug || r.second === p.slug);
  const percent = rule?.percent || 0;
  return (
    <section className="section pairOffer">
      <h2>
        {profile.pairs.includes(p.slug)
          ? "Frequently bought together"
          : "Build a set"}
      </h2>
      <div>
        <img loading="lazy" src={base.image} alt={base.color} />
        <span>+</span>
        <img loading="lazy" src={p.image} alt={p.name} />
        <form
          key={p.slug}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (!size || base.stock?.[size] === 0)
              return say("Select a size for " + base.name + " above.");
            const [color, s] = String(f.get("variant")).split(":");
            say("");
            add([
              { slug: base.slug, tone, size, qty: 1 },
              { slug: p.slug, tone: color, size: s, qty: 1 },
            ]);
          }}
        >
          <strong>
            {base.name} · {base.color} {size}
          </strong>
          {options.length > 1 ? (
            <select
              aria-label="Pair with"
              value={p.slug}
              onChange={(e) => choose(e.target.value)}
            >
              {options.map((x) => (
                <option value={x.slug} key={x.slug}>
                  {x.name}
                </option>
              ))}
            </select>
          ) : (
            <a className="under" href={"/products/" + p.slug + "/"}>
              {p.name}
            </a>
          )}
          <select
            required
            aria-label="Paired color and size"
            name="variant"
            defaultValue=""
          >
            <option value="" disabled>
              Choose color and size
            </option>
            {colors(p).flatMap((t) =>
              p.sizes
                .filter((s) => t.stock[s] > 0)
                .map((s) => (
                  <option key={t.id + s} value={t.id + ":" + s}>
                    {t.color} · {s}
                  </option>
                )),
            )}
          </select>
          <button className="btn dark">
            Add both · {money(((base.price + p.price) * (100 - percent)) / 100)}
          </button>
          {percent > 0 && (
            <small>
              Save {percent}% on the pair. The best eligible offer applies in
              your bag.
            </small>
          )}
          {note && <p role="alert">{note}</p>}
        </form>
      </div>
    </section>
  );
}
export function RewardsSummary() {
  const [p, set] = useState<Profile>();
  useEffect(() => {
    shopAction("profile")
      .then(async (data) => {
        const guestSaved = ids("fts-saved");
        if (data.member && guestSaved.length) {
          data.saved = (await shopAction("wish", { ids: guestSaved })).saved;
          save("fts-saved", []);
        }
        set(data);
      })
      .catch(() => {});
  }, []);
  if (!p?.member) return null;
  return (
    <div className="receipt">
      <strong>
        {p.points} reward points · {money(p.points / 100)}
      </strong>
      <a className="under" href="/?saved=1">
        Saved items ({p.saved.length})
      </a>
      {p.remind && (
        <>
          <a className="under" href="/?restore=1">
            Restore saved bag
          </a>
          <button
            className="under"
            onClick={() =>
              shopAction("remind", { enabled: false }).then(() =>
                set({ ...p, remind: false }),
              )
            }
          >
            Turn off bag reminders
          </button>
        </>
      )}
    </div>
  );
}
