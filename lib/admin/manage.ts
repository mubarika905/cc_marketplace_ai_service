import { reverse } from "../credits";
import { ObjectId } from "mongodb";
import { z } from "zod";
import Stripe from "stripe";
import { database, transaction, live, url } from "../server";
import { initial, Config, landings, aliases } from "../commerce";
import { settings, redirects } from "../config";
import { orders, notifyOrder, mail, emailEnabled } from "../notify";
import { invalid, Problem } from "./auth";
import { allContent } from "../library";
import { reviews } from "../reviews";

const id = (v: unknown) =>
  new ObjectId(
    z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(v),
  );
const stale = (): never => {
  throw new Problem(409, "Record changed. Refresh before saving.");
};
const configSchema = z.object({
  ...Object.fromEntries(
    Object.entries(initial).map(([k, v]) => [
      k,
      typeof v === "boolean"
        ? z.boolean()
        : typeof v === "number"
          ? z.number().min(0).max(999999)
          : z.string().trim().max(5000),
    ]),
  ),
  mockups: z.string().max(45000),
  bulkMin: z.number().int().min(1).max(100000),
  methods: z.string().trim().min(1).max(200),
  shoppingLabel: z
    .string()
    .trim()
    .max(100)
    .regex(/^[^\x00-\x1F]*$/),
  email: z.union([z.literal(""), z.string().email()]),
  percent: z.number().int().min(0).max(90),
  pointsRate: z.number().int().min(0).max(20),
  reminderHours: z.number().int().min(1).max(168),
  quantityFrom: z.number().int().min(2).max(100),
  quantityOff: z.number().int().min(0).max(90),
  lowStock: z.number().int().min(0).max(9999),
  returnDays: z.number().int().min(0).max(3650).default(0),
  returnFee: z.string().trim().max(100).default(""),
  heading: z.string().trim().min(1).max(35),
  tagline: z.string().max(100),
  banner: z.string().max(100),
  ga: z.string().regex(/^(G-[A-Z0-9]{5,20})?$/),
  verification: z.string().regex(/^[a-zA-Z0-9_-]{0,200}$/),
  coupon: z.string().regex(/^[A-Za-z0-9_-]{0,36}$/),
  ends: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
});
export async function overview(ownerId: ObjectId) {
  const db = database();
  const [metrics, logs, messages, support, sessions, styles] =
    await Promise.all([
      orders()
        .aggregate([
          {
            $match: live
              ? { status: "paid" }
              : { status: { $ne: "Cancelled" } },
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              sales: { $sum: { $ifNull: ["$charged", "$total"] } },
              tax: { $sum: "$tax" },
              shipping: { $sum: "$shippingCost" },
              refunds: { $sum: "$refunded" },
              cost: { $sum: "$costTotal" },
              unknown: {
                $sum: {
                  $cond: [
                    { $eq: [{ $ifNull: ["$costTotal", null] }, null] },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ])
        .toArray(),
      db.collection("adminLog").find({}).sort({ _id: -1 }).limit(100).toArray(),
      db
        .collection("messages")
        .find({})
        .sort({ createdAt: -1 })
        .limit(60)
        .toArray(),
      db
        .collection("support")
        .find({})
        .sort({ closed: 1, createdAt: -1 })
        .limit(100)
        .toArray(),
      db
        .collection("adminTokens")
        .find(
          {
            kind: "session",
            origin: new URL(url).origin,
            idle: { $gt: new Date() },
            expires: { $gt: new Date() },
          },
          { projection: { idle: 1, expires: 1 } },
        )
        .toArray(),
      db.collection("products").find({}).toArray(),
    ]);
  const buyers = await orders()
    .aggregate([
      {
        $match: {
          customerId: { $exists: true },
          status: live ? "paid" : { $ne: "Cancelled" },
        },
      },
      {
        $group: {
          _id: "$customerId",
          count: { $sum: 1 },
          spent: {
            $sum: {
              $subtract: [
                { $ifNull: ["$charged", "$total"] },
                { $ifNull: ["$refunded", 0] },
              ],
            },
          },
          latest: { $max: "$createdAt" },
        },
      },
    ])
    .toArray();
  return {
    metrics: metrics[0] || null,
    reviews: await reviews()
      .find({}, { projection: { bytes: 0 } })
      .sort({ createdAt: -1 })
      .toArray(),
    logs,
    messages,
    support,
    buyers,
    sessions: sessions.map((s) => ({
      _id: s._id,
      expires: s.expires as Date,
      current: s._id.equals(ownerId),
    })),
    ready: {
      Database: true,
      "Payment keys": !!(
        process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET
      ),
      "Email delivery": emailEnabled(),
      "Cloud images": !!(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      ),
      "Indexing enabled": process.env.ALLOW_INDEXING === "true",
      HTTPS: url.startsWith("https:"),
      "Approved products": styles.some((s) => s.active && s.approved),
      Monitoring: !!process.env.ALERT_EMAIL,
      Backups: !!(
        process.env.BACKUP_URL &&
        process.env.BACKUP_TOKEN &&
        process.env.BACKUP_KEY &&
        process.env.CRON_SECRET
      ),
    },
  };
}
export async function settleRefund(
  id: ObjectId,
  providerId: string,
  succeeded: boolean,
  revision?: number,
) {
  const db = database();
  const event = await transaction(async (session) => {
    const row = await orders().findOne(
      { _id: id, refundPending: { $gt: 0 } },
      { session },
    );
    if (
      !row ||
      (revision !== undefined && row.revision !== revision) ||
      (row.refundId && row.refundId !== providerId)
    )
      return;
    if (succeeded) await reverse(row, session);
    const cancel = row.pendingCancel && succeeded;
    if (cancel && live)
      for (const line of row.items) {
        const result = await db.collection("products").updateOne(
          {
            slug: line.slug,
            ...(line.tone ? { "tones.id": line.tone } : {}),
          },
          {
            $inc: {
              [(line.tone ? "tones.$.stock." : "stock.") + line.size]: line.qty,
              revision: 1,
            },
          },
          { session },
        );
        if (!result.modifiedCount)
          invalid("Restore the original color before restocking.");
      }
    await orders().updateOne(
      { _id: id },
      {
        $inc: { revision: 1, refunded: succeeded ? row.refundPending : 0 },
        $set: {
          refundPending: 0,
          refundId: providerId,
          pendingCancel: false,
          ...(cancel ? { status: "Cancelled", fulfillment: "Cancelled" } : {}),
          ...(row.request && succeeded
            ? { "request.status": cancel ? "Cancelled" : "Refund issued" }
            : {}),
        },
      },
      { session },
    );
    const action = succeeded
      ? cancel
        ? "Cancelled"
        : "Refund issued"
      : "Refund failed";
    await db
      .collection("adminLog")
      .insertOne(
        { action, id, amount: row.refundPending, time: new Date() },
        { session },
      );
    return action;
  });
  if (event && succeeded)
    await notifyOrder(id, event + " · " + providerId.slice(-6));
}
async function refund(input: Record<string, unknown>) {
  const _id = id(input.id),
    cancel = input.action === "cancel";
  const row = await orders().findOne({ _id });
  if (!row || (row.revision ?? 0) !== input.revision) return stale();
  if (
    (live && row.status !== "paid") ||
    row.status === "Cancelled" ||
    row.refundPending
  )
    invalid("This payment cannot be refunded now.");
  if (cancel && !["New", "Packing"].includes(row.fulfillment || "New"))
    invalid("Shipped orders must be returned.");
  const left = (row.charged ?? row.total) - (row.refunded || 0);
  const amount = cancel
    ? left
    : z.number().int().positive().parse(input.amount);
  if (amount <= 0 || amount > left)
    invalid("Amount exceeds the remaining payment.");
  if (live && (!row.paymentIntent || !process.env.STRIPE_SECRET_KEY))
    invalid("Payment reference unavailable.");
  const lock = await orders().updateOne(
    {
      _id,
      revision: row.revision ?? { $exists: false },
      $or: [{ refundPending: 0 }, { refundPending: { $exists: false } }],
    },
    {
      $set: { refundPending: amount, pendingCancel: cancel, refundId: null },
      $inc: { revision: 1 },
    },
  );
  if (!lock.modifiedCount) stale();
  if (!live) {
    await settleRefund(_id, "demo-" + crypto.randomUUID(), true);
    return { ok: true };
  }
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const result = await stripe.refunds.create(
      {
        payment_intent: row.paymentIntent,
        amount,
        metadata: {
          order: String(_id),
          revision: String((row.revision || 0) + 1),
        },
      },
      { idempotencyKey: "refund-" + _id + "-" + (row.revision || 0) },
    );
    await orders().updateOne(
      { _id, revision: (row.revision || 0) + 1, refundPending: amount },
      { $set: { refundId: result.id } },
    );
    if (["succeeded", "failed", "canceled"].includes(result.status || ""))
      await settleRefund(_id, result.id, result.status === "succeeded");
  } catch (e) {
    if (
      e instanceof Stripe.errors.StripeInvalidRequestError ||
      e instanceof Stripe.errors.StripeAuthenticationError
    )
      await settleRefund(_id, "rejected", false);
    throw new Problem(
      503,
      "Check the payment provider before retrying this refund.",
    );
  }
  return { ok: true };
}

export async function manage(
  input: Record<string, unknown>,
  ownerId: ObjectId,
) {
  const db = database(),
    action = input.action;
  if (action === "refund" || action === "cancel") return refund(input);
  if (action === "settings") {
    const s = configSchema.parse(input.config) as unknown as Config;
    const catalog = await db
      .collection("products")
      .find({}, { projection: { slug: 1 } })
      .toArray();
    const known = new Set(catalog.map((p) => p.slug));
    for (const row of s.bundles.split("\n").filter(Boolean)) {
      const [a, b, off, ...extra] = row.split(",");
      if (
        !known.has(a) ||
        !known.has(b) ||
        a === b ||
        extra.length ||
        !/^\d{1,2}$/.test(off) ||
        +off > 90
      )
        invalid(
          "Use two different products and a discount of 0–90% for each bundle.",
        );
    }
    if (
      [s.featured, s.arrivals]
        .join(",")
        .split(",")
        .some((slug) => slug.trim() && !known.has(slug.trim()))
    )
      invalid("Choose existing products.");
    const pages = new Set([
      "shop",
      "men",
      "women",
      ...Object.keys(landings),
      ...(await allContent())
        .filter((e) => e.kind === "category")
        .map((e) => e.slug),
    ]);
    let rules;
    try {
      rules = redirects(s.redirects);
    } catch {
      invalid("Use one old-slug new-slug pair per line without chains.");
    }
    for (const [from, to] of Object.entries(rules))
      if (!Object.hasOwn(aliases, from) && (pages.has(from) || !pages.has(to)))
        invalid("Redirect an unused slug to an existing collection.");
    for (const src of [s.logo, s.hero, s.favicon, ...s.slides.split(",")])
      if (src && !(await db.collection("adminImages").findOne({ url: src })))
        invalid("Choose a library image.");
    if (s.mockups) {
      const dim = z.number().int().min(0).max(100);
      const list = z
        .record(
          z.string().regex(/^[a-z0-9-]+$/),
          z.object({
            photos: z.record(z.string(), z.string().max(1000)),
            top: dim,
            left: dim,
            width: dim.min(5),
            height: dim.min(5),
          }),
        )
        .parse(JSON.parse(s.mockups));
      for (const x of Object.values(list)) {
        if (x.top + x.height > 100 || x.left + x.width > 100)
          invalid("Keep the print area inside the photo.");
        for (const src of Object.values(x.photos))
          if (
            src &&
            !(await db
              .collection("adminImages")
              .findOne({ url: src, trashed: { $ne: true } }))
          )
            invalid("Choose a library image.");
      }
      s.mockups = JSON.stringify(list);
    }
    const revision = s.revision++;
    const result = await db
      .collection<Config & { _id: string }>("settings")
      .replaceOne({ _id: "store", revision }, s, { upsert: revision === 0 })
      .catch(() => stale());
    if (!result.matchedCount && !result.upsertedCount) stale();
    const { about, shipping, returns, privacy, effective } = s;
    await db
      .collection("pageVersions")
      .insertOne({
        body: { about, shipping, returns, privacy, effective },
        time: new Date(),
        state: "Published",
      });
  } else if (action === "resolve") {
    const status = z
      .enum(["Approved", "Declined", "Received", "Completed"])
      .parse(input.status);
    const _id = id(input.id);
    const row = await orders().findOneAndUpdate(
      {
        _id,
        revision: z.number().int().parse(input.revision),
        request: { $exists: true },
        status: { $ne: "Cancelled" },
        refundPending: { $not: { $gt: 0 } },
      },
      { $set: { "request.status": status }, $inc: { revision: 1 } },
    );
    if (!row) return stale();
    await notifyOrder(_id, row.request.kind + " · " + status);
  } else if (action === "revoke") {
    const _id = id(input.id);
    if (_id.equals(ownerId)) invalid("Use sign out instead.");
    await db
      .collection("adminTokens")
      .deleteOne({ _id, kind: "session", origin: new URL(url).origin });
  } else if (action === "moderateReview") {
    const status = z.enum(["published", "hidden"]).parse(input.status);
    const result = await reviews().updateOne(
      { _id: z.string().max(120).parse(input.id) },
      { $set: { status } },
    );
    if (!result.matchedCount) return stale();
  } else if (action === "closeTicket") {
    await db
      .collection("support")
      .updateOne({ _id: id(input.id) }, { $set: { closed: true } });
  } else if (action === "retry") {
    const m = await db
      .collection<{
        _id: string;
        state: string;
        subject: string;
        body: string;
        to: string;
      }>("messages")
      .findOne({ _id: z.string().parse(input.id), state: "Failed" });
    if (!m || !(await mail(m.to, m.subject, m.body, m._id)))
      invalid("Delivery failed. Check email settings.");
  } else return null;
  await db.collection("adminLog").insertOne({
    action,
    id: typeof input.id === "string" ? input.id : undefined,
    time: new Date(),
  });
  return { ok: true };
}
export async function securityLog(ok: boolean) {
  const time = new Date();
  await database()
    .collection("adminLog")
    .insertOne({
      action: ok ? "Admin signed in" : "Failed admin sign-in",
      time,
    });
  if (process.env.ALERT_EMAIL)
    await mail(
      process.env.ALERT_EMAIL,
      ok ? "Admin signed in" : "Failed admin sign-in",
      "Review sessions in the Activity tab. " + time.toISOString(),
      "security-" + Number(ok) + "-" + Math.floor(+time / 600000),
    );
}
