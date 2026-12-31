import { ObjectId } from "mongodb";
import { z } from "zod";
import { database, live, url } from "../server";
import { issueCard } from "../credits";
import { invalid } from "./auth";

export async function community(input: Record<string, unknown>) {
  const db = database(),
    action = input.action;
  if (action === "community") {
    const [people, cards, points, alerts, carts] = await Promise.all([
      db
        .collection("subscribers")
        .find(
          { live, active: true },
          { projection: { email: 1, updated: 1, leave: 1 } },
        )
        .sort({ updated: -1 })
        .toArray(),
      db
        .collection("giftCards")
        .find({ live }, { projection: { hash: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db
        .collection("wallets")
        .find({ live }, { projection: { owner: 1, points: 1 } })
        .toArray(),
      db
        .collection("restock")
        .find({ live }, { projection: { slug: 1, size: 1, tone: 1 } })
        .toArray(),
      db
        .collection("shoppers")
        .countDocuments({ live, remind: true, due: { $exists: true } }),
    ]);
    return {
      people: people.map(({ leave, ...p }) => ({
        ...p,
        unsubscribe: new URL("/#leave=" + leave, url).href,
      })),
      cards,
      points,
      alerts,
      carts,
    };
  }
  let code: string | undefined,
    ref = "";
  if (action === "issueGift") {
    const amount = z.number().int().min(100).max(100000).parse(input.amount);
    code = await issueCard(amount);
    ref = code.slice(-4);
  } else if (
    ["toggleGift", "removeSubscriber", "removeAlert"].includes(String(action))
  ) {
    ref = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(input.id);
    const key = { live, _id: new ObjectId(ref) };
    if (action === "toggleGift") {
      const r = await db
        .collection("giftCards")
        .updateOne(key, { $set: { active: z.boolean().parse(input.active) } });
      if (!r.matchedCount) invalid("Card unavailable.");
    } else if (action === "removeSubscriber")
      await db
        .collection("subscribers")
        .updateOne(key, {
          $set: { active: false, updated: new Date() },
          $inc: { epoch: 1 },
        });
    else await db.collection("restock").deleteOne(key);
  } else return null;
  await db
    .collection("adminLog")
    .insertOne({ action, ref, time: new Date(), live });
  return { ok: true, code };
}
