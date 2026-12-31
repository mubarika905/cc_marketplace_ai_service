"use client";
import { useState, type ReactNode } from "react";
import { sizes, type Data, type Style, type Order } from "@/lib/admin/model";
import { colors, landings, sku, type Config, type Tone } from "@/lib/commerce";
import { money } from "@/lib/shop";
type Action = (payload: Record<string, unknown>) => void;
const groups: Record<string, Partial<Record<keyof Config, string>>> = {
  Shopping: {
    chatOn: "Enable support chat",
    chatOnline: "Show as online",
    chatHours: "Support hours with timezone",
    quickReplies: "Quick replies · one per line",
    compareFields:
      "Comparison columns · blank for all or comma-separated Price, Fabric, GSM, Fit, Sizes, Availability, Customization",
    fitCharts:
      "Body measurement limits in inches · one row per size. Product or category slug,size,chest,waist,hip,inseam,height. Use 0 for unused measurements.",
  },
  Wholesale: {
    designPricing: "Print and embroidery pricing notes",
    bulkOn: "Accept quote requests",
    bulkMin: "Minimum order quantity",
    bulkStyles: "Eligible product slugs, comma separated (blank for all)",
    bulkTiers: "Quantity pricing tiers and terms",
    methods: "Decoration methods, comma separated",
  },
  Store: {
    heading: "Hero heading",
    tagline: "Subheading",
    banner: "Announcement",
    logo: "Logo",
    favicon: "Site icon",
    hero: "Cover image",
    slides: "Additional slides",
    featured: "Featured products",
    arrivals: "New arrivals",
    email: "Support & low stock email",
    phone: "Support phone",
    lowStock: "Low stock threshold per size",
    notifyLow: "Email inventory alerts",
  },
  Delivery: {
    shippingFee: "Standard shipping ($)",
    freeOver: "Free standard shipping from ($, 0 disables)",
    delivery: "Standard delivery estimate",
    expressFee: "Express shipping ($, 0 disables)",
    expressDelivery: "Express estimate",
    tax: "Calculate tax at hosted checkout",
    shipping: "Shipping policy",
    returns: "Returns and exchanges",
    returnDays: "Return window in days (0 hides the window)",
    returnFee: "Return shipping or fee summary",
    privacy: "Privacy notice",
    terms: "Terms of sale",
  },
  Promotions: {
    coupon: "Promo code",
    percent: "Discount percentage (0–90)",
    minimum: "Minimum merchandise value ($)",
    ends: "Last day (UTC)",
    automatic: "Apply to every qualifying bag without a code",
  },
  SEO: {
    homeTitle: "Homepage title",
    description: "Search description",
    verification: "Search Console verification token",
    ga: "GA4 measurement ID",
    watchTerms: "Extra US keywords to monitor · one per line",
    vitalsOn: "Collect Core Web Vitals and funnel counts after consent",
    linksOn: "Suggest related guides and collections",
    shoppingOn: "Enable Google Shopping feed",
    shoppingLabel: "Shopping campaign label",
    rankOn: "Sync US Search Console positions daily",
    monitorOn: "Check store links daily",
    redirects: "Collection redirects · one old-slug new-slug pair per line",
  },
};
function list(s: string) {
  return s.split(",").filter(Boolean);
}
function toggle(s: string, x: string) {
  return (
    list(s).includes(x) ? list(s).filter((y) => y !== x) : [...list(s), x]
  ).join(",");
}
export function Controls({
  data,
  tab,
  msg,
  busy,
  send,
  bulk,
}: {
  data: Data;
  tab: string;
  msg: ReactNode;
  busy: boolean;
  send: Action;
  bulk: (file: File) => void;
}) {
  const [s, set] = useState(data.config),
    o = data.overview,
    m = o.metrics;
  const products = data.products;
  const units = products.flatMap((p) =>
    colors(p).flatMap((t) =>
      sizes.map((size) => ({
        sku: sku(p, t.id, size),
        n: t.stock[size],
        p,
        t,
        size,
      })),
    ),
  );
  const low = units.filter((x) => x.p.active && x.n <= s.lowStock);
  const csv = [
    "slug,tone,size,units,price,sale,revision",
    ...units.map(({ p, t, size, n }) =>
      [p.slug, t.id, size, n, p.price, p.sale || 0, p.revision].join(","),
    ),
  ].join("\r\n");
  return (
    <section className="controls">
      <h1>{tab}</h1>
      {msg}
      {groups[tab] && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send({ action: "settings", config: s });
          }}
        >
          <fieldset disabled={busy} className="card">
            {Object.entries(groups[tab]).map(([key, label]) => {
              const k = key as keyof Config,
                v = s[k];
              const update = (val: string | number | boolean) =>
                set({ ...s, [k]: val });
              if (k === "featured" || k === "arrivals")
                return (
                  <details key={k}>
                    <summary>
                      {label} · {list(v as string).length} selected
                    </summary>
                    {products.map((p) => (
                      <label key={p.slug}>
                        <input
                          type="checkbox"
                          checked={list(s[k]).includes(p.slug)}
                          onChange={() => update(toggle(s[k], p.slug))}
                        />{" "}
                        {p.name}
                      </label>
                    ))}
                  </details>
                );
              if (["logo", "favicon", "hero", "slides"].includes(k))
                return (
                  <details key={k}>
                    <summary>
                      {label} · {v ? "Selected" : "Default"}
                    </summary>
                    <small>
                      Upload files in Images, then choose here. Select again to
                      remove.
                    </small>
                    <div className="assets">
                      {data.media.map((src) => (
                        <button
                          type="button"
                          aria-pressed={list(String(v)).includes(src)}
                          key={src}
                          onClick={() =>
                            update(
                              k === "slides"
                                ? toggle(s.slides, src)
                                : v === src
                                  ? ""
                                  : src,
                            )
                          }
                        >
                          <img src={src} alt={"Choose " + label} />
                        </button>
                      ))}
                    </div>
                  </details>
                );
              if (typeof v === "boolean")
                return (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={v}
                      onChange={(e) => update(e.target.checked)}
                    />{" "}
                    {label}
                  </label>
                );
              return (
                <label key={k}>
                  {label}
                  {[
                    "quickReplies",
                    "fitCharts",
                    "shipping",
                    "returns",
                    "privacy",
                    "terms",
                    "redirects",
                    "watchTerms",
                    "description",
                  ].includes(k) ? (
                    <textarea
                      value={v}
                      rows={5}
                      onChange={(e) => update(e.target.value)}
                    />
                  ) : (
                    <input
                      value={v}
                      min={0}
                      step={
                        ["lowStock", "percent", "returnDays"].includes(k)
                          ? 1
                          : 0.01
                      }
                      type={
                        typeof v === "number"
                          ? "number"
                          : k === "ends"
                            ? "date"
                            : k === "email"
                              ? "email"
                              : "text"
                      }
                      onChange={(e) =>
                        update(
                          typeof v === "number"
                            ? Number(e.target.value)
                            : e.target.value,
                        )
                      }
                    />
                  )}
                </label>
              );
            })}
            <button className="primary">Save {tab.toLowerCase()}</button>
          </fieldset>
        </form>
      )}
      {tab === "SEO" && (
        <div className="card">
          <h2>Search destinations</h2>
          <a href="/feed.xml/" target="_blank">
            Merchant feed
          </a>
          <a href="/sitemap.xml" target="_blank">
            Sitemap
          </a>
          <p>
            Edit titles and descriptions in Products, Categories, Landing pages
            and Blog. These US shopping pages appear automatically when matching
            items are published.
          </p>
          {Object.entries(landings)
            .filter(([slug]) =>
              data.entries.some(
                (e) => e.kind === "landing" && e.slug === slug && e.published,
              ),
            )
            .map(([slug, [title]]) => (
              <a key={slug} href={"/" + slug + "/"} target="_blank">
                {title}
              </a>
            ))}
        </div>
      )}
      {tab === "Reports" && (
        <>
          <div className="card">
            <h2>{data.demo ? "Demo orders" : "Paid orders"} · all time</h2>
            {m ? (
              <>
                <div className="statline">
                  {Object.entries({
                    Orders: String(m.count),
                    "Gross receipts": money(m.sales / 100),
                    Refunds: money(m.refunds / 100),
                    "Net receipts": money((m.sales - m.refunds) / 100),
                    "Estimated merchandise profit": m.unknown
                      ? "Missing costs"
                      : money(
                          (m.sales - m.shipping - m.refunds - m.tax - m.cost) /
                            100,
                        ),
                  }).map(([label, value]) => (
                    <div key={label}>
                      <small>{label}</small>
                      <strong
                        style={
                          value === "Missing costs"
                            ? { fontSize: "1rem" }
                            : undefined
                        }
                      >
                        {value}
                      </strong>
                    </div>
                  ))}
                </div>
                <small>
                  Profit excludes tax, shipping receipts and payment fees.
                  Returned stock costs are not added back.
                </small>
              </>
            ) : (
              <p>No sales recorded yet.</p>
            )}
            <h2>Customer purchases</h2>
            {!o.buyers.length && (
              <p>No purchases linked to a customer account yet.</p>
            )}
            {o.buyers.map((b) => (
              <div key={String(b._id)}>
                {data.users.find((u) => u.id === String(b._id))?.email ||
                  "Customer"}{" "}
                · {b.count} orders · {money(b.spent / 100)} ·{" "}
                {new Date(b.latest).toLocaleDateString()}
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Inventory · {units.reduce((n, x) => n + x.n, 0)} units</h2>
            <a
              download="inventory.csv"
              href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
            >
              Export price & inventory CSV ↓
            </a>
            <label>
              Import edited CSV
              <input
                type="file"
                accept=".csv"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) bulk(f);
                }}
              />
            </label>
            <small>
              Edit units per size and repeat the same prices for all rows of a
              style. Only changed styles are saved.
            </small>
            <details>
              <summary>
                {low.length} sizes at or below {s.lowStock} units
              </summary>
              {low.map((x) => (
                <p key={x.sku}>
                  {x.p.name} · {x.t.color} · {x.size} · {x.n} left
                </p>
              ))}
            </details>
          </div>
        </>
      )}
      {tab === "Inbox" && (
        <>
          <div className="card">
            <h2>{data.demo ? "Demo reviews" : "Product reviews"}</h2>
            {!o.reviews.length && <p>No reviews yet.</p>}
            {o.reviews.map((r) => (
              <div className="statline" key={r._id}>
                <div>
                  <strong>
                    {r.slug} · {r.stars}/5 · {r.fit}
                  </strong>
                  <p>{r.text}</p>
                  {r.photo && (
                    <a
                      href={"/api/review-photo/" + r.photo + "/"}
                      target="_blank"
                      rel="noopener"
                    >
                      <img
                        src={"/api/review-photo/" + r.photo + "/"}
                        alt="Review photo"
                        width={100}
                      />
                    </a>
                  )}
                  <small>{r.status}</small>
                </div>
                {r.status !== "published" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      send({
                        action: "moderateReview",
                        id: r._id,
                        status: "published",
                      })
                    }
                  >
                    Publish
                  </button>
                )}
                {r.status !== "hidden" && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      send({
                        action: "moderateReview",
                        id: r._id,
                        status: "hidden",
                      })
                    }
                  >
                    Hide
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Customer support</h2>
            {!o.support.length && <p>No inquiries yet.</p>}
            {o.support.map((t) => (
              <div key={t._id}>
                <strong>{t.name}</strong> ·{" "}
                <a href={"mailto:" + encodeURIComponent(t.email)}>{t.email}</a>
                <p>{t.message}</p>
                {t.closed ? (
                  "Closed"
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => send({ action: "closeTicket", id: t._id })}
                  >
                    Mark resolved
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Email history</h2>
            {o.messages.map((t) => (
              <details key={t._id}>
                <summary>
                  {t.state} · {t.subject}
                </summary>
                <small>{t.to}</small>
                <p>{t.body}</p>
                {t.state === "Failed" && (
                  <button onClick={() => send({ action: "retry", id: t._id })}>
                    Retry delivery
                  </button>
                )}
              </details>
            ))}
          </div>
        </>
      )}
      {tab === "Activity" && (
        <>
          <div className="card">
            <h2>Launch checks</h2>
            <div>
              {s.shipping && s.returns && s.terms && s.privacy && s.email
                ? "✓"
                : "○"}{" "}
              Store contact and policies
            </div>
            {Object.entries(o.ready).map(([k, v]) => (
              <div key={k}>
                {v ? "✓" : "○"} {k}
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Admin sessions</h2>
            {o.sessions.map((t) => (
              <div key={t._id}>
                {t.current ? "This session" : "Other session"} · expires{" "}
                {new Date(t.expires).toLocaleString()}{" "}
                {!t.current && (
                  <button onClick={() => send({ action: "revoke", id: t._id })}>
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="card">
            <h2>Recent activity</h2>
            {o.logs.map((l) => (
              <details key={l._id}>
                <summary>
                  {l.action} · {l.slug || ""} ·{" "}
                  {new Date(l.time).toLocaleString()}
                </summary>
                <p>{JSON.stringify(l, null, 2)}</p>
              </details>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function parseBulk(text: string, styles: Style[]) {
  const [header, ...rows] = text.trim().split(/\r?\n/);
  if (
    header !== "slug,tone,size,units,price,sale,revision" ||
    rows.length > 20000
  )
    throw Error("Use the exported CSV format.");
  const edits = new Map<string, Style>(),
    seen = new Set<string>();
  for (const row of rows) {
    const [slug, tone, size, n, price, sale, rev, ...rest] = row.split(","),
      key = [slug, tone, size].join();
    const orig = styles.find((p) => p.slug === slug),
      old = edits.get(slug);
    if (
      !orig ||
      String(orig.revision) !== rev ||
      rest.length ||
      seen.has(key) ||
      !sizes.includes(size) ||
      !/^\d{1,5}$/.test(n) ||
      ![price, sale].every((x) => /^\d{1,5}(\.\d{1,2})?$/.test(x)) ||
      +price < 1 ||
      (+sale && (+sale >= +price || +sale < 1)) ||
      (old && (old.price !== +price || old.sale !== +sale))
    )
      throw Error("Check prices, units and revision for " + slug);
    seen.add(key);
    const p = old || { ...structuredClone(orig), price: +price, sale: +sale };
    const t = colors(p).find((x) => x.id === tone);
    if (!t) throw Error("Unknown color for " + slug);
    t.stock[size] = Number(n);
    edits.set(slug, p);
  }
  return [...edits.values()].filter((p) => {
    const old = styles.find((x) => x.slug === p.slug)!;
    return (
      old.price !== p.price ||
      (old.sale || 0) !== p.sale ||
      JSON.stringify(colors(old)) !== JSON.stringify(colors(p))
    );
  });
}

export function Options({
  p,
  update,
  data,
  upload,
  inventory,
}: {
  p: Style;
  update: (v: Partial<Style>) => void;
  data: Data;
  inventory: boolean;
  upload: (file: File, done: (src: string) => void) => void;
}) {
  const tones = p.tones || [];
  const patch = (id: string, v: Partial<Tone>) =>
    update({ tones: tones.map((t) => (t.id === id ? { ...t, ...v } : t)) });
  return (
    <>
      {!inventory && (
        <details className="extras">
          <summary>Pricing, specifications & search</summary>
          {(
            [
              ["sku", "Base SKU"],
              ["barcode", "Barcode"],
              ["sale", "Sale price ($, 0 disables)"],
              ["cost", "Unit cost ($, private)"],
              ["hex", "Base swatch"],
              ["fabric", "Fabric composition"],
              ["gsm", "Fabric weight (GSM)"],
              ["fit", "Fit"],
              ["modelFit", "Model height and size worn"],
              ["alt", "Image description"],
              ["metaTitle", "SEO title"],
              ["metaDescription", "SEO description"],
            ] as const
          ).map(([k, label]) => {
            const numeric = ["cost", "sale", "gsm"].includes(k);
            return (
              <label key={k}>
                {label}
                <input
                  type={numeric ? "number" : k === "hex" ? "color" : "text"}
                  min={0}
                  step={k === "gsm" ? 1 : 0.01}
                  value={p[k] ?? (k === "hex" ? "#dde2db" : "")}
                  onChange={(e) =>
                    update({
                      [k]: numeric ? Number(e.target.value) : e.target.value,
                    })
                  }
                />
              </label>
            );
          })}
          <label>
            Size chart · enter one row per size, including units
            <textarea
              rows={7}
              value={p.chart || ""}
              onChange={(e) => update({ chart: e.target.value })}
              placeholder="Size | Chest (in) | Length (in)"
            />
          </label>
          <label>
            Care instructions
            <textarea
              value={p.care || ""}
              onChange={(e) => update({ care: e.target.value })}
            />
          </label>
        </details>
      )}
      {tones.map((t) => (
        <div className="extras" key={t.id}>
          <strong>{t.color || "Additional color"}</strong>
          {!inventory && (
            <>
              <label>
                Color name
                <input
                  required
                  value={t.color}
                  onChange={(e) => patch(t.id, { color: e.target.value })}
                />
              </label>
              <label>
                Swatch
                <input
                  type="color"
                  value={t.hex}
                  onChange={(e) => patch(t.id, { hex: e.target.value })}
                />
              </label>
              <div className="assets">
                {t.gallery.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() =>
                      patch(t.id, {
                        gallery: t.gallery.filter((x) => x !== src),
                      })
                    }
                  >
                    <img src={src} alt="Remove photo" />
                  </button>
                ))}
              </div>
              {t.gallery.length < 5 && (
                <>
                  <label>
                    Upload color photo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f)
                          upload(f, (url) =>
                            patch(t.id, { gallery: [...t.gallery, url] }),
                          );
                      }}
                    />
                  </label>
                  <details>
                    <summary>Choose image from library</summary>
                    <div className="assets">
                      {data.media
                        .filter((src) => !t.gallery.includes(src))
                        .map((src) => (
                          <button
                            key={src}
                            type="button"
                            onClick={() =>
                              patch(t.id, { gallery: [...t.gallery, src] })
                            }
                          >
                            <img src={src} alt="Use photo" />
                          </button>
                        ))}
                    </div>
                  </details>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  update({ tones: tones.filter((x) => x.id !== t.id) })
                }
              >
                Remove color
              </button>
            </>
          )}
          <div className="counts">
            {sizes.map((s) => (
              <label key={s}>
                {s}
                <input
                  required
                  type="number"
                  min={0}
                  max={99999}
                  value={t.stock[s]}
                  onChange={(e) =>
                    patch(t.id, {
                      stock: { ...t.stock, [s]: Number(e.target.value) },
                    })
                  }
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      {!inventory && tones.length < 15 && (
        <button
          type="button"
          className="outline"
          onClick={() =>
            update({
              tones: [
                ...tones,
                {
                  id: crypto.randomUUID().slice(0, 8),
                  hex: "#999999",
                  color: "",
                  gallery: [],
                  stock: Object.fromEntries(sizes.map((s) => [s, 0])),
                },
              ],
            })
          }
        >
          + Add color and photos
        </button>
      )}
    </>
  );
}
export function Service({ order: o, send }: { order: Order; send: Action }) {
  const [amount, set] = useState(""),
    r = o.request,
    balance = o.total - (o.refunded || 0);
  function print(pack: boolean) {
    document.body.classList.toggle("packing", pack);
    window.print();
    document.body.classList.remove("packing");
  }
  return (
    <div className="extras">
      <small>
        {o.service} · shipping {money((o.shippingCost || 0) / 100)} · discount{" "}
        {money((o.discount || 0) / 100)} · tax {money((o.tax || 0) / 100)} ·
        refunded {money((o.refunded || 0) / 100)}
        {o.giftUsed || o.pointsUsed ? (
          <span>
            {" "}
            · Includes {money((o.giftUsed || 0) / 100)} gift credit and{" "}
            {o.pointsUsed || 0} points in discounts.
          </span>
        ) : null}
      </small>
      <div className="statline">
        <button type="button" onClick={() => print(false)}>
          Print invoice
        </button>
        <button type="button" onClick={() => print(true)}>
          Packing slip
        </button>
      </div>
      <div className="paper">
        <h2>YourTracksuit · {o.code}</h2>
        <strong className="invoiceTitle">Invoice</strong>
        <strong className="packTitle">Packing slip</strong>
        <p>
          {o.status} · {new Date(o.createdAt).toLocaleDateString()} ·{" "}
          {o.address}
        </p>
        {o.items.map((l, i) => (
          <p key={i}>
            {l.qty} × {l.name} · {l.color} · {l.size}{" "}
            <span>{money((l.cents * l.qty) / 100)}</span>
          </p>
        ))}
        <span>
          Shipping {money((o.shippingCost || 0) / 100)} · Discount{" "}
          {money((o.discount || 0) / 100)} · Tax {money((o.tax || 0) / 100)} ·
          Total {money(o.total / 100)} · Refunded{" "}
          {money((o.refunded || 0) / 100)}
        </span>
      </div>
      {r && (
        <>
          <strong>
            {r.kind} · {r.status}
          </strong>
          <p>{r.reason}</p>
          {!o.refundPending && o.status !== "Cancelled" && (
            <div className="statline">
              {["Approved", "Declined", "Received", "Completed"].map(
                (status) => (
                  <button
                    type="button"
                    key={status}
                    onClick={() => send({ action: "resolve", status })}
                  >
                    {status}
                  </button>
                ),
              )}
            </div>
          )}
        </>
      )}
      {o.refundPending ? (
        <strong>Refund in progress</strong>
      ) : (
        balance > 0 &&
        ["paid", "demo"].includes(o.status) && (
          <details>
            <summary>
              Refund or cancel · {money(balance / 100)} remaining
            </summary>
            <label>
              Refund amount ($)
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={
                !/^\d+(\.\d{1,2})?$/.test(amount) ||
                +amount <= 0 ||
                +amount * 100 > balance + 0.001
              }
              onClick={() =>
                confirm(
                  "Issue " + money(+amount) + " refund without restocking?",
                ) &&
                send({ action: "refund", amount: Math.round(+amount * 100) })
              }
            >
              Issue refund
            </button>
            {["Packing", "New"].includes(o.fulfillment) && (
              <button
                type="button"
                onClick={() =>
                  confirm(
                    "Cancel this order and refund the balance? Live orders will be restocked.",
                  ) && send({ action: "cancel" })
                }
              >
                Cancel and refund balance
              </button>
            )}
          </details>
        )
      )}
    </div>
  );
}
