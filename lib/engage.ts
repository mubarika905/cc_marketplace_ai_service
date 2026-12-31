import { z } from "zod";
import type { Document } from "mongodb";
import { customer } from "./customer";
import { database, live, url, products } from "./server";
import {
  consume,
  issueMail,
  newKey,
  mail,
  orders,
  emailEnabled,
  localMailEnabled,
} from "./notify";
import { type Config, pick } from "./commerce";
import { parseCart, type Product, type Line } from "./shop";

function fail(message: string): never {
  const err = new Error(message);
  err.name = "PreferenceError";
  throw err;
}
const token = z.string().regex(/^[a-zA-Z0-9_-]{43}$/);
const hour = 3600000;
export async function preferences(
  input: Record<string, unknown>,
  user: Awaited<ReturnType<typeof customer>>,
  cfg: Config,
) {
  const db = database(),
    now = new Date(),
    action = input.action;
  const subs = db.collection("subscribers"),
    profiles = db.collection("shoppers"),
    alerts = db.collection("restock");
  if (action === "leave") {
    const key = token.parse(input.token);
    await Promise.all([
      subs.updateOne(
        { live, leave: key },
        { $set: { active: false, updated: now }, $inc: { epoch: 1 } },
      ),
      profiles.updateOne(
        { live, leave: key },
        { $set: { remind: false }, $unset: { cart: 1, due: 1 } },
      ),
      alerts.deleteOne({ live, leave: key }),
    ]);
    return { message: "Your email preference has been removed." };
  }
  if (action === "subscribe" && cfg.newsletterOn) {
    const email = z
      .string()
      .trim()
      .email()
      .max(254)
      .toLowerCase()
      .parse(input.email);
    await subs.createIndex({ live: 1, email: 1 }, { unique: true });
    const row = await subs.findOneAndUpdate(
      { live, email },
      {
        $setOnInsert: {
          active: false,
          leave: newKey(),
          epoch: 1,
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (!row) fail("Unable to subscribe right now.");
    const res = await subs.updateOne(
      {
        _id: row._id,
        active: false,
        $or: [
          { lastSent: { $lt: new Date(+now - 600000) } },
          { lastSent: { $exists: false } },
        ],
      },
      { $set: { lastSent: now } },
    );
    if (!localMailEnabled() && !emailEnabled())
      fail("Newsletter email is not configured yet.");
    if (res.modifiedCount)
      await issueMail(email, "confirm", row._id, row.epoch);
    return {
      message: "Check your inbox to confirm if you’re new to the list.",
    };
  }
  if (action === "confirm" && cfg.newsletterOn) {
    const grant = await consume(input.token, "confirm");
    if (
      !grant ||
      !(
        await subs.updateOne(
          { _id: grant.id, live, epoch: grant.epoch },
          { $set: { active: true, updated: now }, $inc: { epoch: 1 } },
        )
      ).modifiedCount
    )
      fail("This link has expired. Sign up again.");
    return { message: "You’re subscribed to YourTracksuit." };
  }
  if (!user?.verified) fail("Sign in and verify your email first.");
  const me = { live, owner: user._id };
  if (action === "alert" && cfg.alertsOn) {
    const where = z
      .object({
        slug: z.string().max(90),
        tone: z.string().max(36),
        size: z.string().max(5),
      })
      .parse(input);
    const p = pick(
      (await products()).find((x) => x.slug === where.slug),
      where.tone,
    );
    if (!p || !p.sizes.includes(where.size) || p.stock?.[where.size] !== 0)
      fail("Select an unavailable size.");
    const key = { ...me, ...where };
    await alerts.createIndex(
      { owner: 1, live: 1, slug: 1, tone: 1, size: 1 },
      { unique: true },
    );
    if (input.remove) {
      await alerts.deleteOne(key);
      return { message: "Alert removed." };
    }
    await alerts.updateOne(
      key,
      { $setOnInsert: { createdAt: now, leave: newKey(), next: now } },
      { upsert: true },
    );
    return {
      message:
        "We’ll email you once when " +
        p.color +
        " in " +
        where.size +
        " returns.",
    };
  }
  if (action === "restore")
    return {
      cart: (await profiles.findOne({ ...me, remind: true }))?.cart || [],
    };
  if (action === "remind" || action === "cart") {
    await profiles.createIndex({ owner: 1, live: 1 }, { unique: true });
    if (action === "remind" && input.enabled === false) {
      await profiles.updateOne(me, {
        $set: { remind: false },
        $unset: { cart: 1, due: 1 },
      });
      return { message: "Bag reminders off." };
    }
    if (!cfg.remindersOn) fail("Reminders are paused.");
    const opt = action === "remind" && input.enabled === true;
    const cart =
      Array.isArray(input.cart) && !input.cart.length
        ? []
        : parseCart(input.cart, await products());
    await profiles.updateOne(
      { ...me, ...(opt ? {} : { remind: true }) },
      {
        $set: {
          ...(opt ? { remind: true, leave: newKey() } : {}),
          updated: now,
          cart,
          ...(cart.length
            ? { due: new Date(+now + cfg.reminderHours * hour) }
            : {}),
        },
        ...(cart.length ? {} : { $unset: { due: 1 } }),
      },
      { upsert: opt },
    );
    return { message: "Bag reminders enabled." };
  }
  fail("This feature is paused.");
}

export async function deliverReminders(cfg: Config, catalog: Product[]) {
  const db = database(),
    now = new Date();
  if (!emailEnabled() && !localMailEnabled()) return;
  const deadline = Date.now() + 18000;
  async function send(
    row: Document,
    kind: "stock" | "bag",
    subject: string,
    text: string,
  ) {
    const member = await db
      .collection("customers")
      .findOne({ _id: row.owner, verified: true, disabled: false });
    if (!member) return true;
    const body =
      text +
      "\n\nStop these reminders " +
      new URL("/#leave=" + row.leave, url).href;
    const key =
      kind + "-" + row._id + "-" + Number(row.updated || row.createdAt);
    const sent = await mail(member.email, subject, body, key);
    return sent || localMailEnabled();
  }
  const alerts = db.collection("restock");
  if (cfg.alertsOn)
    for (const row of await alerts
      .find({ live, next: { $lte: now } })
      .sort({ next: 1 })
      .limit(200)
      .toArray()) {
      if (Date.now() > deadline) break;
      const product = pick(
        catalog.find((p) => p.slug === row.slug),
        row.tone,
      );
      const claimed = await alerts.updateOne(
        { _id: row._id, next: row.next },
        { $set: { next: new Date(+now + hour) } },
      );
      if (!claimed.matchedCount || !product?.stock?.[row.size]) continue;
      const target =
        "/products/" + row.slug + "/?color=" + row.tone + "&size=" + row.size;
      if (
        await send(
          row,
          "stock",
          "Back in stock · " + product.name,
          product.color +
            " · " +
            row.size +
            " is available again. " +
            new URL(target, url).href,
        )
      )
        await alerts.deleteOne({ _id: row._id });
    }
  const profiles = db.collection("shoppers");
  if (cfg.remindersOn)
    for (const row of await profiles
      .find({ live, remind: true, due: { $lte: now } })
      .sort({ due: 1 })
      .limit(50)
      .toArray()) {
      if (Date.now() > deadline) break;
      const claimed = await profiles.updateOne(
        { _id: row._id, remind: true, due: row.due, updated: row.updated },
        { $set: { due: new Date(+now + hour) } },
      );
      if (!claimed.matchedCount) continue;
      const lines = (row.cart as Line[]).flatMap((i) => {
        const p = pick(
          catalog.find((x) => x.slug === i.slug),
          i.tone,
        );
        return p?.stock?.[i.size]
          ? [p.name + " · " + p.color + " · " + i.size]
          : [];
      });
      const bought = await orders().findOne({
        customerId: row.owner,
        createdAt: { $gte: row.updated },
        ...(live ? { status: { $in: ["paid", "pending"] } } : {}),
      });
      if (
        !lines.length ||
        bought ||
        +now - row.updated > 14 * 24 * hour ||
        (await send(
          row,
          "bag",
          "YourTracksuit bag",
          lines.join("\n") +
            "\n\nReturn to your bag " +
            new URL("/?restore=1", url).href,
        ))
      ) {
        await profiles.updateOne(
          { _id: row._id, updated: row.updated },
          { $unset: { due: 1, ...(bought ? { cart: 1 } : {}) } },
        );
      }
    }
}
