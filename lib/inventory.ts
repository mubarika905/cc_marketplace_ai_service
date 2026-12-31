import {available} from "./modules";
import { hold, reverse } from "./credits";
import { ObjectId } from "mongodb";
import { transaction, database } from "./server";
import type { Line } from "./shop";

type Item = Line & { cents: number; name: string; color: string };
export class Unavailable extends Error {}
export async function reserve(order: {
  items: Item[];
  createdAt: Date;
  total: number;
}) {
  const db = database();
  return transaction(async (session) => {
    for (const item of order.items) {
      const path = (item.tone ? "tones.$.stock." : "stock.") + item.size;
      if (!/^(XS|S|M|L|XL|XXL)$/.test(item.size)) throw new Unavailable();
      const current=await db.collection("products").findOne({slug:item.slug},{session,projection:{plan:1,sale:1,price:1}});
      if(!current||!available(current.plan)||Math.round((available(current.plan,true)&&current.sale||current.price)*100)!==item.cents)throw new Unavailable();
      const changed = await db.collection("products").updateOne(
        {
          slug: item.slug,
          active: true,
          approved: true,
          name: item.name,

          ...(item.tone
            ? {
                tones: {
                  $elemMatch: {
                    id: item.tone,
                    color: item.color,
                    ["stock." + item.size]: { $gte: item.qty },
                  },
                },
              }
            : { color: item.color, [path]: { $gte: item.qty } }),
        },
        { $inc: { [path]: -item.qty, revision: 1 } },
        { session },
      );
      if (!changed.modifiedCount) throw new Unavailable();
    }
    await hold(order, session);
    const result = await db
      .collection("orders")
      .insertOne(
        { ...order, status: "pending", fulfillment: "New", reserved: true },
        { session },
      );
    await db.collection("adminLog").insertOne(
      {
        action: "Stock reserved",
        time: new Date(),
        id: result.insertedId,
        items: order.items,
      },
      { session },
    );
    return result.insertedId;
  });
}
export async function release(id: ObjectId, sessionId?: string) {
  const db = database();
  await transaction(async (session) => {
    const order = await db.collection("orders").findOneAndUpdate(
      {
        _id: id,
        status: "pending",
        reserved: true,
        ...(sessionId
          ? { $or: [{ session: sessionId }, { session: { $exists: false } }] }
          : { session: { $exists: false } }),
      },
      { $set: { reserved: false, status: "expired" } },
      { session },
    );
    if (!order) return;
    await reverse(order, session, true);
    await db
      .collection("adminLog")
      .insertOne(
        { action: "Stock released", id, time: new Date(), items: order.items },
        { session },
      );
    for (const item of order.items as Item[]) {
      const result = await db.collection("products").updateOne(
        { slug: item.slug, ...(item.tone ? { "tones.id": item.tone } : {}) },
        {
          $inc: {
            [(item.tone ? "tones.$.stock." : "stock.") + item.size]: item.qty,
            revision: 1,
          },
        },
        { session },
      );
      if (!result.matchedCount) throw Error("Inventory record missing");
    }
  });
}
