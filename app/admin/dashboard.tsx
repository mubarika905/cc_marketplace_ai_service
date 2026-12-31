"use client";
import { Records } from "./desk";
import OrderDesign from "../custom/order-design";
import { Bell, Menu } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Boxes,
  ChevronRight,
  LockKeyhole,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
  X,
  ShieldCheck,
  Users,
  Layers,
  BookOpen,
  MessageCircle,
  Images,
} from "lucide-react";
import { money } from "@/lib/shop";
import { colors } from "@/lib/commerce";
import { Growth } from "./growth";
import { Gift, Mail, ShoppingBasket } from "lucide-react";
import { Controls, Options, Service, parseBulk } from "./controls";
import {
  Settings,
  ChartColumn,
  Inbox,
  Activity,
  Truck,
  Tags,
  Globe,
} from "lucide-react";
import "./controls.css";
import { AdminUsers } from "./admin-users";
import { Workspace } from "./workspace";
import {
  sizes,
  stages,
  type Order,
  type Style,
  type Data,
} from "@/lib/admin/model";
import "./workspace.css";
import "./admin.css";

const nav = [
  ["Products", Package],
  ["Inventory", Boxes],
  ["Orders", ShoppingBag],
  ["Customers", Users],
  ["Categories", Layers],
  ["Images", Images],
  ["Blog", BookOpen],
  ["FAQs", MessageCircle],
  ["Landing pages", Globe],
  ["Reports", ChartColumn],
  ["Inbox", Inbox],
  ["Store", Settings],
  ["Delivery", Truck],
  ["Promotions", Tags],
  ["SEO", Globe],
  ["Activity", Activity],
  ["Bundles", ShoppingBasket],
  ["Rewards", Gift],
  ["Search insights", Globe],
  ["Community", Mail],
  ["Shopping", Globe],
  ["Chat", Globe],
  ["Designer", Globe],
  ["Wholesale", Globe],
  ["Quotations", Globe],
  ["Store pages", Globe],
  ["Media cleanup", Images],
  ["Calendar", Globe],
  ["Find records", Search],
  ["Notifications", Bell],
  ["Admin users", ShieldCheck],
] as const;
const sections: Record<string, string[]> = {
  Catalog: [
    "Products",
    "Inventory",
    "Categories",
    "Images",
    "Media cleanup",
    "Designer",
  ],
  Sales: ["Orders", "Quotations", "Customers", "Wholesale", "Delivery"],
  Publishing: ["Blog", "FAQs", "Landing pages", "Store pages", "Calendar"],
  Marketing: [
    "SEO",
    "Search insights",
    "Promotions",
    "Bundles",
    "Rewards",
    "Community",
  ],
  Support: ["Inbox", "Chat", "Notifications"],
  Workspace: ["Store", "Admin users", "Shopping", "Reports", "Activity", "Find records"],
};
type Tab = (typeof nav)[number][0];
function Brand() {
  return (
    <a href="/" className="logo" aria-label="YourTracksuit home">
      <svg viewBox="0 0 46 35" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 1h34l-4 8H9zM8 13h28l-4 8H5zM4 25h13l-4 9H0z"
        />
      </svg>
      YOURTRACKSUIT
    </a>
  );
}
function empty(): Style {
  return {
    name: "",
    description: "",
    category: "hoodies",
    gender: "Men",
    slug: "",
    color: "",
    price: 0,
    sizes,
    stock: Object.fromEntries(sizes.map((s) => [s, 0])),
    active: false,
    approved: false,
    revision: 0,
    image: "",
    gallery: [],
  };
}
function total(p: Style) {
  return colors(p)
    .flatMap((t) => Object.values(t.stock))
    .reduce((x, y) => x + y, 0);
}
function status(p: Style) {
  return !p.active ? "Archived" : p.approved ? "Approved" : "Preview";
}
function stockStatus(p: Style, threshold: number) {
  return !total(p)
    ? "Sold out"
    : Math.min(...colors(p).flatMap((t) => Object.values(t.stock))) <= threshold
      ? "Low stock"
      : "In stock";
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      className="sheet drawer"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="head">
        <h2>{title}</h2>
        <button
          type="button"
          className="panelClose"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
class Unauthorized extends Error {}

export default function Dashboard({ configured }: { configured: boolean }) {
  const [data, set] = useState<Data | null>(null),
    [busy, busySet] = useState(configured),
    [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [tab, view] = useState<Tab>("Products"),
    [query, search] = useState(""),
    [filter, filterBy] = useState(""),
    [product, edit] = useState<Style | null>(null),
    [order, manage] = useState<Order | null>(null),
    [create, creating] = useState(false),
    [identifier, setIdentifier] = useState(""),
    [showPassword, setShowPassword] = useState(false),
    [adminPassword, setAdminPassword] = useState("");
  function clear() {
    set(null);
    edit(null);
    manage(null);
    tell("");
    search("");
    setIdentifier("");
    setAdminPassword("");
    setShowPassword(false);
  }
  async function api<T = unknown>(payload: Record<string, unknown> | File) {
    const file = payload instanceof File;
    const r = await fetch("/api/admin/", {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": file ? "application/octet-stream" : "application/json",
        "X-FTS-Admin": "1",
        ...(!file && payload.op === "proof" ? { "x-fts-proof": "1" } : {}),
      },
      body: file ? payload : JSON.stringify(payload),
    });
    if (r.status === 401) clear();
    const value = await r.json();
    if (r.status === 401) throw new Unauthorized(value.error);
    if (!r.ok)
      throw Error(value.error || "That action could not be completed.");
    return value as T;
  }
  async function run(fn: () => Promise<void>) {
    busySet(true);
    fail("");
    tell("");
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again.");
    } finally {
      busySet(false);
    }
  }
  async function refresh(more = false) {
    const d = await api<Data>({
      action: "load",
      cursor: more ? data?.next : undefined,
    });
    if (more && data) d.orders = [...data.orders, ...d.orders];
    set(d);
  }
  useEffect(() => {
    if (configured)
      void run(async () => {
        try {
          await refresh();
        } catch (e) {
          if (!(e instanceof Unauthorized)) throw e;
        }
      });
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [configured]);
  useEffect(() => {
    if (!data) return;
    const timeout = setTimeout(() => {
      clear();
      fail("Your session expired. Sign in again.");
    }, 30 * 60000);
    return () => clearTimeout(timeout);
  }, [data]);
  const [alerts, Alerts] = useState(0);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("records"))
      view("Find records");
  }, []);
  useEffect(() => {
    if (!data) return;
    let active = true;
    api<{ unread: number }>({ action: "desk", group: "Notifications" })
      .then((r) => {
        if (active) Alerts(r.unread);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data, tab]);
  const closeMenu = () =>
    document.querySelector(".ftsAdmin")?.classList.remove("drawerOpen");
  function change(next: Tab, by = "") {
    closeMenu();
    history.replaceState(null, "", location.pathname);
    view(next);
    search("");
    filterBy(by);
    tell("");
    fail("");
  }
  function openProduct(p?: Style) {
    creating(!p);
    edit(p ?? empty());
    fail("");
    tell("");
  }
  function update(patch: Partial<Style>) {
    edit((p) => (p ? { ...p, ...patch } : null));
  }
  function close() {
    if (!busy) {
      edit(null);
      manage(null);
      fail("");
    }
  }
  const msg = error ? (
    <p role="alert">{error}</p>
  ) : notice ? (
    <p role="status">{notice}</p>
  ) : null;
  if (!data)
    return (
      <main className="ftsAdmin login">
        <div className="signin">
          <Brand />
          <div>
            <span className="eyeline">
              <LockKeyhole size={15} /> Private workspace
            </span>
            <h1>Store admin</h1>
            {!configured ? (
              <p>
                Owner sign-in is offline. Connect the store database and set the
                site address to continue.
              </p>
            ) : (
              <>
                <p>Use your admin email or username. Omit the @ before your username.</p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setShowPassword(false);
                    void run(async () => {
                      await api({
                        action: "login",
                        identifier: identifier.trim(),
                        password: adminPassword,
                      });
                      setIdentifier("");
                      setAdminPassword("");
                      await refresh();
                    });
                  }}
                >
                  <label>
                    Email or username
                    <input
                      type="text"
                      autoComplete="username"
                      required
                      disabled={busy}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      disabled={busy}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                    />
                  </label>
                  <label className="showPassword">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={e => setShowPassword(e.target.checked)}
                    />
                    Show password
                  </label>
                  <button
                    className="primary"
                    disabled={busy || !identifier || !adminPassword}
                  >
                    Sign in <ChevronRight />
                  </button>
                </form>
                {msg}
              </>
            )}
          </div>
          <a href="/">
            Back to store <ArrowUpRight size={16} />
          </a>
        </div>
        <div
          className="loginPhoto"
          role="img"
          aria-label="YourTracksuit fleece collection"
        />
      </main>
    );
  const { products, orders } = data,
    inventory = tab === "Inventory",
    isOrders = tab === "Orders";
  const categories = Object.fromEntries(
    data.entries
      .filter((e) => e.kind === "category")
      .map((e) => [e.slug, e.title]),
  );
  const extended =
    tab !== "Products" && tab !== "Inventory" && tab !== "Orders";
  const visible = products.filter(
    (p) =>
      (!filter ||
        filter === status(p) ||
        filter === stockStatus(p, data.config.lowStock) ||
        filter === p.category) &&
      [
        p.name,
        p.slug,
        p.color,
        p.sku,
        p.barcode,
        ...colors(p).map((t) => t.color),
        p.gender,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const shown = orders.filter(
    (o) =>
      (!filter || o.fulfillment === filter) &&
      [
        o.code,
        o.email,
        o.tracking,
        o.request?.kind,
        o.request?.status,
        ...o.items.map((i) => i.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const low = products.filter(
    (p) => stockStatus(p, data.config.lowStock) !== "In stock" && p.active,
  ).length;
  const stats = [
    ["Active styles", products.filter((p) => p.active).length, Package],
    [
      "Available units",
      products.reduce((n, p) => n + (p.active ? total(p) : 0), 0),
      Boxes,
    ],
    ["Low or sold out", low, RefreshCw],
  ] as const;
  return (
    <main className="ftsAdmin console">
      <aside>
        <Brand />
        <div className="group">
          {Object.entries(sections).map(([title, items]) => (
            <div key={title}>
              <small>{title}</small>
              {items.map((name) => {
                const [label, Icon] = nav.find(([l]) => l === name)!;
                return (
                  <button
                    key={label}
                    title={label}
                    aria-pressed={tab === label}
                    onClick={() => change(label)}
                  >
                    <Icon />
                    {label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className="identity">
          <span>
            <ShieldCheck />
            <strong className="adminName">@{data.adminUsername}</strong>
          </span>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api({ action: "signOut" });
                clear();
              })
            }
          >
            <LogOut />
            Sign out
          </button>
        </div>
      </aside>
      <div className="desk">
        <div className="quick">
          <button
            aria-label="Toggle navigation"
            onClick={() =>
              document
                .querySelector(".ftsAdmin")
                ?.classList.toggle(
                  matchMedia("(max-width:990px)").matches
                    ? "drawerOpen"
                    : "fold",
                )
            }
          >
            <Menu />
          </button>
          <span>
            Admin /{" "}
            {Object.keys(sections).find((s) => sections[s].includes(tab))} /{" "}
            {tab}
          </span>
          <button
            className="currentAdmin"
            title={"Signed in as @" + data.adminUsername}
            onClick={() => change("Admin users")}
          >
            <ShieldCheck /> <strong className="adminName">@{data.adminUsername}</strong>
          </button>
          <button onClick={() => change("Find records")}>
            <Search /> Search
          </button>
          <button onClick={() => change("Notifications")}>
            <Bell /> Alerts {alerts || ""}
          </button>
        </div>
        <div className="toolbar">
          <span className="eyeline">
            <i />
            {data.local
              ? "Local demo"
              : data.demo
                ? "Demo store"
                : "Live store"}
          </span>
          <div>
            <button
              aria-label="Refresh"
              disabled={busy}
              onClick={() => run(() => refresh())}
            >
              <RefreshCw />
            </button>
            <a href="/" target="_blank" rel="noopener">
              View store <ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="body">
          {tab === "Admin users" ? (
            <AdminUsers
              api={api}
              refreshKey={data}
              onCustomers={() => change("Customers")}
              onSignOut={(message) => {
                clear();
                tell(message);
              }}
            />
          ) : tab === "Media cleanup" ? (
            <Planner key={tab} api={api} />
          ) : tab === "Calendar" ? (
            <Planner key={tab} api={api} calendar />
          ) : tab === "Store pages" ? (
            <PagesEditor
              key={tab}
              api={api}
              cfg={data.config}
              refresh={refresh}
            />
          ) : tab === "Quotations" ? (
            <Quotes key={tab} api={api} />
          ) : tab === "Designer" ? (
            <Templates key={tab} api={api} data={data} refresh={refresh} />
          ) : tab === "Chat" ? (
            <ChatInbox key={tab} api={api} replies={data.config.quickReplies} />
          ) : tab === "Find records" || tab === "Notifications" ? (
            <Records
              key={tab}
              api={api}
              initial={tab === "Notifications" ? tab : "All"}
              go={(s) => change(s as Tab)}
            />
          ) : tab === "Search insights" ? (
            <SearchPanel api={api} />
          ) : ["Community", "Bundles", "Rewards"].includes(tab) ? (
            <Growth
              key={tab + data.config.revision}
              tab={tab}
              api={api}
              data={data}
              busy={busy}
              run={run}
              refresh={refresh}
              tell={tell}
              msg={msg}
            />
          ) : nav.findIndex(([label]) => tab === label) >= 9 ? (
            <Controls
              key={tab + data.config.revision}
              data={data}
              tab={tab}
              msg={msg}
              busy={busy}
              send={(payload) =>
                run(async () => {
                  await api(payload);
                  await refresh();
                  tell("Saved.");
                })
              }
              bulk={(file) =>
                run(async () => {
                  if (file.size > 2000000)
                    throw Error("CSV must be under 2 MB.");
                  const changes = parseBulk(await file.text(), products);
                  if (!changes.length) return tell("No changes found.");
                  if (!confirm("Update " + changes.length + " products?"))
                    return;
                  let saved = 0;
                  try {
                    for (const product of changes) {
                      await api({ action: "edit", product });
                      saved++;
                    }
                  } catch {
                    throw Error(
                      saved +
                        " products updated. Export again to review remaining rows.",
                    );
                  } finally {
                    await refresh();
                  }
                  tell(saved + " products updated.");
                })
              }
            />
          ) : extended ? (
            <Workspace
              key={tab}
              tab={tab}
              data={data}
              busy={busy}
              msg={msg}
              submit={async (payload) => await api(payload)}
              upload={async (file) => (await api<{ url: string }>(file)).url}
              refresh={refresh}
              run={run}
              tell={tell}
              reset={() => {
                fail("");
                tell("");
              }}
            />
          ) : (
            <>
              <div className="head">
                <h1>{tab}</h1>
                {!isOrders && (
                  <button className="primary" onClick={() => openProduct()}>
                    <Plus />
                    Add product
                  </button>
                )}
              </div>
              {!product && !order && msg}
              {inventory && (
                <div className="stats">
                  {stats.map(([label, value, Icon]) => (
                    <div key={label}>
                      <Icon />
                      {label}
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
              )}
              {isOrders && (
                <p>
                  {data.demo
                    ? "Demo orders only. Updates do not send shipments or change stock."
                    : "Payments are confirmed automatically. Update fulfillment here."}
                </p>
              )}
              <div className="records">
                <div className="filtersA">
                  <label>
                    <Search />
                    <input
                      aria-label="Search records"
                      placeholder={
                        isOrders
                          ? "Search loaded orders"
                          : "Search products or colors"
                      }
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Filter records"
                    value={filter}
                    onChange={(e) => filterBy(e.target.value)}
                  >
                    <option value="">All {tab.toLowerCase()}</option>
                    {(inventory
                      ? ["In stock", "Low stock", "Sold out"]
                      : isOrders
                        ? stages
                        : [
                            "Preview",
                            "Approved",
                            "Archived",
                            ...Object.keys(categories),
                          ]
                    ).map((v) => (
                      <option key={v} value={v}>
                        {categories[v] || v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {(isOrders
                          ? [
                              "Order",
                              "Received",
                              "Payment",
                              "Total",
                              "Fulfillment",
                              "",
                            ]
                          : inventory
                            ? ["Product", ...sizes, "Units", "Status", ""]
                            : [
                                "Product",
                                "Category",
                                "Price",
                                "Units",
                                "Status",
                                "",
                              ]
                        ).map((label) => (
                          <th key={label}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {isOrders
                        ? shown.map((o) => (
                            <tr
                              key={o.id}
                              onClick={() => {
                                manage(o);
                                fail("");
                                tell("");
                              }}
                            >
                              <td>
                                <button>{o.code}</button>
                                {o.request && (
                                  <small>
                                    {o.request.kind} · {o.request.status}
                                  </small>
                                )}
                                {!!o.refunded && (
                                  <small>
                                    Refunded {money(o.refunded / 100)}
                                  </small>
                                )}
                              </td>
                              <td data-label="Received">
                                {new Date(o.createdAt).toLocaleDateString(
                                  "en-US",
                                )}
                              </td>
                              <td data-label="Payment">{o.status}</td>
                              <td data-label="Total">{money(o.total / 100)}</td>
                              <td data-label="Fulfillment">
                                <span className="tag">{o.fulfillment}</span>
                              </td>
                              <td>
                                <ChevronRight />
                              </td>
                            </tr>
                          ))
                        : visible.map((p) => (
                            <tr key={p.slug} onClick={() => openProduct(p)}>
                              <td>
                                <button className="prod">
                                  <img src={p.image} alt="" />
                                  <span>
                                    {p.name}
                                    <small>
                                      {p.color} · {p.gender}
                                    </small>
                                  </span>
                                </button>
                              </td>
                              {inventory ? (
                                sizes.map((s) => (
                                  <td
                                    key={s}
                                    data-label={s}
                                    className={
                                      colors(p).some(
                                        (t) =>
                                          t.stock[s] <= data.config.lowStock,
                                      )
                                        ? "units low"
                                        : "units"
                                    }
                                  >
                                    {colors(p).reduce(
                                      (n, t) => n + t.stock[s],
                                      0,
                                    )}
                                  </td>
                                ))
                              ) : (
                                <>
                                  <td data-label="Category">
                                    {categories[p.category]}
                                  </td>
                                  <td data-label="Price">
                                    {money(p.sale || p.price)}
                                  </td>
                                </>
                              )}
                              <td data-label="Units">{total(p)}</td>
                              <td data-label="Status">
                                <span
                                  className="tag"
                                  data-state={
                                    inventory
                                      ? stockStatus(p, data.config.lowStock)
                                      : status(p)
                                  }
                                >
                                  {inventory
                                    ? stockStatus(p, data.config.lowStock)
                                    : status(p)}
                                </span>
                              </td>
                              <td>
                                <ChevronRight />
                              </td>
                            </tr>
                          ))}
                    </tbody>
                  </table>
                </div>
                {!(isOrders ? shown : visible).length &&
                  (isOrders && !orders.length ? (
                    <div className="none orderEmpty">
                      <h2>No orders yet</h2>
                      <p>
                        Complete a demo checkout in the storefront to create an
                        order here. Demo checkouts do not charge a payment
                        method.
                      </p>
                      <a className="outline" href="/">
                        Open storefront <ArrowUpRight />
                      </a>
                    </div>
                  ) : (
                    <p className="none">
                      No matches. Try another search or filter.
                    </p>
                  ))}
                <div className="bottom">
                  <span>
                    {isOrders ? shown.length : visible.length}{" "}
                    {isOrders ? "orders" : "products"}
                    {inventory ? " · Low stock starts at 3 units per size" : ""}
                  </span>
                  {isOrders && data.next && (
                    <button
                      disabled={busy}
                      onClick={() => run(() => refresh(true))}
                    >
                      Load more
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {product && (
        <Dialog
          title={
            create
              ? "Add product"
              : inventory
                ? "Edit inventory"
                : "Edit product"
          }
          close={close}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api({ action: create ? "create" : "edit", product });
                edit(null);
                await refresh();
                tell("Product saved.");
              });
            }}
          >
            <fieldset disabled={busy}>
              {inventory && !create && (
                <div className="prod">
                  <img src={product.image} alt="" />
                  <strong>{product.name}</strong>
                </div>
              )}
              {(!inventory || create) && (
                <>
                  <label>
                    Product name
                    <input
                      required
                      maxLength={110}
                      value={product.name}
                      onChange={(e) =>
                        update({
                          name: e.target.value,
                          ...(create ? { slug: slugify(e.target.value) } : {}),
                        })
                      }
                    />
                  </label>
                  <label>
                    Product URL slug
                    <input
                      disabled={!create}
                      required
                      maxLength={90}
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      value={product.slug}
                      onChange={(e) => update({ slug: e.target.value })}
                    />
                  </label>
                  <div className="pair">
                    <label>
                      Category
                      <select
                        value={product.category}
                        onChange={(e) => update({ category: e.target.value })}
                      >
                        {Object.entries(categories).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Collection
                      <select
                        value={product.gender}
                        onChange={(e) => update({ gender: e.target.value })}
                      >
                        <option>Men</option>
                        <option>Women</option>
                      </select>
                    </label>
                  </div>
                  <div className="pair">
                    <label>
                      Color
                      <input
                        required
                        maxLength={48}
                        value={product.color}
                        onChange={(e) => update({ color: e.target.value })}
                      />
                    </label>
                    <label>
                      Price (USD)
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        max="99999"
                        required
                        defaultValue={product.price || ""}
                        onChange={(e) =>
                          update({ price: Number(e.target.value) })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    Description
                    <textarea
                      required
                      maxLength={1600}
                      rows={3}
                      value={product.description}
                      onChange={(e) => update({ description: e.target.value })}
                    />
                  </label>
                  <div>
                    <strong>Photos</strong>
                    <p>
                      First photo is the cover. Select another to make it the
                      cover.
                    </p>
                    <div className="images">
                      {product.gallery.map((url, i) => (
                        <div key={url}>
                          <button
                            type="button"
                            aria-label={"Set cover " + (i + 1)}
                            onClick={() =>
                              update({
                                gallery: [
                                  url,
                                  ...product.gallery.filter(
                                    (src) => src !== url,
                                  ),
                                ],
                              })
                            }
                          >
                            <img src={url} alt={"Photo " + (i + 1)} />
                          </button>
                          <button
                            type="button"
                            aria-label={"Remove photo " + (i + 1)}
                            onClick={() =>
                              update({
                                gallery: product.gallery.filter(
                                  (src) => src !== url,
                                ),
                              })
                            }
                          >
                            <Trash2 />
                          </button>
                        </div>
                      ))}
                    </div>
                    {product.gallery.length < 5 && (
                      <label className="uploader">
                        <Upload />
                        Upload photo
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            if (file.size > 4000000)
                              return fail("Use an image under 4 MB.");
                            void run(async () => {
                              const { url } = await api<{ url: string }>(file);
                              update({ gallery: [...product.gallery, url] });
                            });
                          }}
                        />
                      </label>
                    )}
                    {product.gallery.length < 5 && data.media.length > 0 && (
                      <details>
                        <summary>Choose from library</summary>
                        <div className="assets">
                          {data.media
                            .filter((src) => !product.gallery.includes(src))
                            .map((src) => (
                              <button
                                type="button"
                                key={src}
                                onClick={() =>
                                  update({ gallery: [...product.gallery, src] })
                                }
                              >
                                <img src={src} alt="Use this photo" />
                              </button>
                            ))}
                        </div>
                      </details>
                    )}
                    <small>
                      Up to five photos, 4 MB each. JPEG, PNG or WebP.
                    </small>
                  </div>
                </>
              )}
              <Options
                data={data}
                p={product}
                update={update}
                inventory={inventory}
                upload={(file, done) =>
                  run(async () => done((await api<{ url: string }>(file)).url))
                }
              />
              <div>
                <strong>{product.color} · Available units by size</strong>
                <div className="counts">
                  {sizes.map((s) => (
                    <label key={s}>
                      {s}
                      <input
                        type="number"
                        min={0}
                        max={99999}
                        required
                        defaultValue={product.stock[s]}
                        onChange={(e) =>
                          update({
                            stock: {
                              ...product.stock,
                              [s]: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                <p>
                  {total(product)} total units. A zero count marks a size sold
                  out.
                </p>
              </div>
              {(!inventory || create) && (
                <label>
                  Visibility
                  <select
                    value={status(product)}
                    onChange={(e) =>
                      update({
                        active: e.target.value !== "Archived",
                        approved: e.target.value === "Approved",
                      })
                    }
                  >
                    <option value="Archived">
                      Archived · Hidden from store
                    </option>
                    <option value="Preview">Preview · Demo only</option>
                    <option value="Approved">
                      Approved · Available for sale
                    </option>
                  </select>
                </label>
              )}
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" className="outline" onClick={close}>
                Cancel
              </button>
              <button
                disabled={busy || !product.gallery.length}
                className="primary"
              >
                {busy ? "Working…" : create ? "Create product" : "Save changes"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {order && (
        <Dialog title={order.code} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api({
                  action: "order",
                  order: {
                    id: order.id,
                    revision: order.revision,
                    fulfillment: order.fulfillment,
                    carrier: order.carrier || "Other",
                    tracking: order.tracking || "",
                    note: order.note || "",
                  },
                });
                manage(null);
                await refresh();
                tell("Order updated.");
              });
            }}
          >
            <fieldset disabled={busy}>
              <div>
                <span className="tag">{order.status}</span>
                <p>{new Date(order.createdAt).toLocaleString("en-US")}</p>
              </div>
              {order.items.map((l) => (
                <div key={l.slug + l.size + l.tone} className="head">
                  <div>
                    {l.name}
                    <small>
                      {l.color} · {l.size} × {l.qty}
                    </small>
                  </div>
                  <strong>{money((l.qty * l.cents) / 100)}</strong>
                </div>
              ))}
              <div className="head">
                <strong>Order total</strong>
                <strong>{money(order.total / 100)}</strong>
              </div>
              {order.hasDesign && <OrderDesign key={order.id} id={order.id} api={api}/>}
              {order.email && (
                <div>
                  <strong>Delivery</strong>
                  <p>{order.email}</p>
                  <p>{order.address}</p>
                </div>
              )}
              <label>
                Fulfillment
                <select
                  disabled={!data.demo && order.status !== "paid"}
                  value={order.fulfillment}
                  onChange={(e) =>
                    manage({ ...order, fulfillment: e.target.value })
                  }
                >
                  {stages.map((s, i) => (
                    <option
                      key={s}
                      disabled={
                        ![0, 1].includes(
                          i -
                            stages.indexOf(
                              orders.find((o) => o.id === order.id)
                                ?.fulfillment as (typeof stages)[number],
                            ),
                        )
                      }
                    >
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <Service
                order={order}
                send={(payload) =>
                  run(async () => {
                    await api({
                      ...payload,
                      id: order.id,
                      revision: order.revision,
                    });
                    manage(null);
                    await refresh();
                    tell("Order updated.");
                  })
                }
              />
              <label>
                Carrier
                <select
                  value={order.carrier || "Other"}
                  onChange={(e) =>
                    manage({ ...order, carrier: e.target.value })
                  }
                >
                  {["Other", "USPS", "UPS", "FedEx", "DHL"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Tracking number
                <input
                  maxLength={100}
                  value={order.tracking || ""}
                  onChange={(e) =>
                    manage({ ...order, tracking: e.target.value })
                  }
                />
              </label>
              <label>
                Internal note
                <textarea
                  maxLength={1000}
                  rows={4}
                  value={order.note || ""}
                  onChange={(e) => manage({ ...order, note: e.target.value })}
                />
              </label>
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" className="outline" onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Save changes
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </main>
  );
}
import SearchPanel from "./search-panel";
import Planner from "./planner";
import PagesEditor from "./pages-editor";
import Quotes from "./quotes";
import Templates from "./templates";
import ChatInbox from "./live-chat";
