import { ObjectId } from "mongodb";
import { z } from "zod";
import { database, live, transaction } from "../server";
import { allContent } from "../library";
import { settings } from "../config";
import { colors } from "../commerce";
import { invalid } from "./auth";
import { issueMail, emailEnabled, localMailEnabled } from "../notify";
import { pageRows, type RecordRow } from "../modules";
export async function desk(input: Record<string, unknown>) {
  const db = database(),
    orders = db.collection(live ? "orders" : "demoOrders"),
    users = db.collection("customers"),
    prefs = db.collection("deskPreferences");
  const { op, group, id, value } = z
    .object({
      op: z.string().default("list"),
      group: z.string().default("All"),
      id: z.string().default(""),
      value: z.string().max(4000).default(""),
    })
    .parse(input);
  if (op === "read" || op === "mute") {
    await prefs.updateOne(
      { live },
      {
        $set: op === "read" ? { read: new Date() } : { mute: value.split(",") },
      },
      { upsert: true },
    );
    return { ok: true };
  }
  if (
    op === "profile" ||
    op === "note" ||
    op === "reset" ||
    op === "revoke" ||
    op === "erase"
  ) {
    const _id = new ObjectId(
        z
          .string()
          .regex(/^[a-f0-9]{24}$/)
          .parse(id),
      ),
      u = await users.findOne({ _id });
    if (!u) invalid("Customer unavailable");
    if (op === "note")
      await users.updateOne({ _id }, { $set: { privateNote: value } });
    if (op === "reset") {
      if (u.disabled || (!emailEnabled() && !localMailEnabled()))
        invalid("Check account and email settings");
      if (!(await issueMail(u.email, "reset", _id, u.epoch)))
        invalid("Could not send the password reset email. Check email settings.");
    }
    if (op === "revoke" || op === "erase") {
      if (op === "erase" && value !== u.email)
        invalid("Confirm the account email.");
      await transaction(async (session) => {
        await users.updateOne(
          { _id },
          {
            $inc: { epoch: 1, revision: 1 },
            ...(op === "erase"
              ? {
                  $set: {
                    disabled: true,
                    name: "Removed customer",
                    email: id + "@removed.invalid",
                    verified: false,
                    privateNote: "",
                    recovery: "",
                    password: "",
                  },
                }
              : {}),
          },
          { session },
        );
        await db
          .collection("customerSessions")
          .deleteMany({ owner: _id }, { session });
        if (op === "erase") {
          for (const k of ["shoppers", "restock"])
            await db.collection(k).deleteMany({ owner: _id }, { session });
          await db
            .collection("subscribers")
            .deleteMany({ email: u.email }, { session });
        }
        await db
          .collection("adminLog")
          .insertOne({ time: new Date(), action: op, id }, { session });
      });
    }
    if (op !== "profile") return { ok: true };
    const history = await orders
      .find(
        { customerId: _id },
        {
          projection: {
            code: 1,
            total: 1,
            charged: 1,
            refunded: 1,
            earned: 1,
            pointsUsed: 1,
            status: 1,
            "shipping.address": 1,
            createdAt: 1,
          },
        },
      )
      .sort({ _id: -1 })
      .toArray();
    const shopper = await db
      .collection("shoppers")
      .findOne(
        { owner: _id, live },
        { projection: { saved: 1, points: 1, wishlist: 1 } },
      );
    return {
      note: u.privateNote || "",
      verified: !!u.verified,
      history,
      shopper: {
        saved: shopper?.saved || [],
        points:
          (await db.collection("wallets").findOne({ owner: _id, live }))
            ?.points || 0,
      },
      spent: history.reduce(
        (a, h) =>
          a +
          (h.status !== "Cancelled" && (!live || h.status === "paid")
            ? Math.max(
                0,
                Number(h.charged ?? h.total ?? 0) - Number(h.refunded || 0),
              )
            : 0),
        0,
      ),
    };
  }
  if (op === "versions" || op === "draft") {
    const coll = db.collection("pageVersions");
    if (op === "versions")
      return coll.find().sort({ _id: -1 }).limit(80).toArray();
    const body = z
      .object({
        about: z.string().max(5000),
        shipping: z.string().max(5000),
        returns: z.string().max(5000),
        privacy: z.string().max(5000),
        effective: z.string().max(30),
      })
      .parse(input.body);
    await coll.insertOne({ body, time: new Date(), state: "Draft" });
    return { ok: true };
  }
  if (op === "calendar" || op === "schedule") {
    const catalog = await db
        .collection("products")
        .find(
          {},
          { projection: { name: 1, slug: 1, plan: 1, active: 1, approved: 1 } },
        )
        .toArray(),
      blog = (await allContent()).filter((e) => e.kind === "blog"),
      plans = await db.collection("journalPlans").find().toArray();
    const entries = [
      ...catalog.map((p) => ({
        id: "product/" + p.slug,
        name: p.name,
        plan: p.plan,
        enabled: p.active && (!live || p.approved),
      })),
      ...blog.map((e) => ({
        id: "blog/" + e.slug,
        name: e.title,
        plan: plans.find((x) => x.slug === e.slug)?.plan,
        enabled: e.published,
      })),
    ];
    if (op === "calendar") return entries;
    if (!entries.some((e) => e.id === id)) invalid("Missing record");
    const d = z.union([z.literal(""), z.string().datetime()]),
      plan = z
        .object({ from: d, until: d, saleFrom: d, saleUntil: d })
        .parse(input.plan);
    if (
      (plan.until && plan.until <= plan.from) ||
      (plan.saleUntil && plan.saleUntil <= plan.saleFrom)
    )
      invalid("End must follow start");
    const slug = id.split("/")[1];
    if (id.startsWith("blog/"))
      await db
        .collection("journalPlans")
        .updateOne({ slug }, { $set: { plan } }, { upsert: true });
    else
      await db
        .collection("products")
        .updateOne({ slug }, { $set: { plan }, $inc: { revision: 1 } });
    return { ok: true };
  }
  if (["media", "trash", "restore", "alt"].includes(op)) {
    const images = db.collection("adminImages");
    const refs = [
      ...(await db.collection("products").find().toArray()).map((p) => [
        p.name,
        JSON.stringify(p),
      ]),
      ...(await allContent()).map((e) => [e.title, e.image]),
      ["Store settings", JSON.stringify(await settings())],
    ];
    const files = await images
      .find({}, { projection: { bytes: 0 } })
      .sort({ _id: -1 })
      .toArray();
    const records = files.map((f) => ({
      id: String(f._id),
      url: f.url,
      alt: f.alt || "",
      size: f.fileSize,
      dimensions: f.dimensions,
      trash: !!f.trashed,
      usage: refs.filter(([, s]) => s?.includes(f.url)).map(([n]) => n),
      duplicate:
        !!f.digest && files.some((x) => x !== f && x.digest === f.digest),
    }));
    if (op === "media") return records;
    const record = records.find((x) => x.id === id);
    if (!record || (op === "trash" && record.usage.length))
      invalid("Only unused images can move to trash");
    await images.updateOne(
      { _id: new ObjectId(id) },
      {
        $set:
          op === "alt"
            ? { alt: value.slice(0, 180) }
            : { trashed: op === "trash" },
      },
    );
    return { ok: true };
  }
  const rows: RecordRow[] = [],
    alerts: RecordRow[] = [],
    pref = await prefs.findOne({ live }),
    mute: string[] = pref?.mute || [],
    cfg = await settings();
  function add(r: RecordRow, alert = false) {
    if (alert && !mute.includes(r.group)) alerts.push(r);
    if (group === "All" || group === r.group) rows.push(r);
  }
  const date = (v: Date | string | undefined) =>
    v ? new Date(v).toISOString() : "";
  const needs = (g: string) => ["All", "Notifications", g].includes(group);
  if (needs("Customers"))
    for (const u of await users
      .find(
        {},
        {
          projection: {
            email: 1,
            name: 1,
            verified: 1,
            createdAt: 1,
            disabled: 1,
          },
        },
      )
      .toArray())
      add(
        {
          group: "Customers",
          id: String(u._id),
          title: u.name,
          detail: u.email + " · " + (u.verified ? "Verified" : "Unverified"),
          state: u.disabled ? "Suspended" : "Active",
          date: date(u.createdAt),
        },
        true,
      );
  if (needs("Orders"))
    for (const o of await orders
      .find(
        {},
        {
          projection: {
            code: 1,
            createdAt: 1,
            status: 1,
            fulfillment: 1,
            total: 1,
            email: 1,
            request: 1,
          },
        },
      )
      .toArray())
      add(
        {
          group: "Orders",
          id: String(o._id),
          title: o.code || String(o._id),
          state: o.fulfillment || o.status || "New",
          date: date(o.createdAt),
          detail: [o.email, o.status, o.total, o.request?.kind].join(" "),
          amount: o.total,
        },
        true,
      );
  if (needs("Products") || needs("Inventory"))
    for (const p of await db.collection("products").find().toArray()) {
      const stock = colors(p as never).reduce(
        (n, t) => n + Object.values(t.stock).reduce((a, b) => a + b, 0),
        0,
      );
      const row = {
        id: p.slug,
        title: p.name,
        detail: [
          p.category,
          p.gender,
          p.sku,
          "$" + p.price,
          stock + " units",
        ].join(" · "),
        amount: p.price,
        image: p.image,
        date: date(p.updatedAt || p._id.getTimestamp()),
      };
      add({ ...row, group: "Products", state: p.active ? "Active" : "Draft" });
      add(
        {
          ...row,
          group: "Inventory",
          state:
            stock === 0
              ? "Sold out"
              : stock <= cfg.lowStock
                ? "Low"
                : "Available",
        },
        stock <= cfg.lowStock,
      );
    }
  if (needs("Content"))
    for (const e of await allContent())
      add({
        id: e.kind + "/" + e.slug,
        title: e.title,
        group: "Content",
        state: e.published ? "Published" : "Draft",
        detail: e.kind + " · " + e.keyword,
      });
  if (needs("Quotations"))
    for (const r of await db
      .collection("quotes")
      .find(
        { live },
        {
          projection: {
            id: 1,
            name: 1,
            kind: 1,
            status: 1,
            updated: 1,
            email: 1,
          },
        },
      )
      .toArray())
      add(
        {
          group: "Quotations",
          id: r.id,
          title: r.name,
          state: r.status,
          detail: r.kind + " · " + r.email,
          date: date(r.updated),
        },
        true,
      );
  if (needs("Chat"))
    for (const r of await db.collection("threads").find({ live }).toArray())
      add(
        {
          group: "Chat",
          id: String(r._id),
          title: r.name,
          state: r.status,
          detail: r.email + " " + r.order,
          date: date(r.updated),
        },
        r.unread,
      );
  // extra records
  const unseen = alerts.filter(
    (r) => !pref?.read || (r.date || "") > date(pref.read),
  );
  const params = z
    .object({
      q: z.string().max(150).default(""),
      state: z.string().default(""),
      page: z.number().int().positive().default(1),
      size: z
        .union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)])
        .default(10),
      sort: z.string().default("Newest"),
      start: z.string().default(""),
      end: z.string().default(""),
    })
    .parse(input);
  return {
    ...pageRows(
      group === "Notifications" ? alerts : rows,
      params.q,
      params.state,
      params.page,
      params.size,
      params.sort,
      params.start,
      params.end,
    ),
    mute,
    unread: unseen.length,
  };
}
