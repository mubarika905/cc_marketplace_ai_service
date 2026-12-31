import { readJSON } from "@/lib/read-json";
import { z } from "zod";

import { customer } from "@/lib/customer";
import { database, products, url, live } from "@/lib/server";
import { settings } from "@/lib/config";
import { allowed } from "@/lib/limits";
import { orders } from "@/lib/notify";
import { preferences } from "@/lib/engage";
const json = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const error = (error: string, status = 400) => json({ error }, status);
const slug = z.string().regex(/^[a-z0-9-]{1,90}$/);
export async function POST(req: Request) {
  if (!process.env.MONGODB_URI)
    return error("Community features require the connected store.", 503);
  if (
    req.headers.get("origin") !== new URL(url).origin ||
    req.headers.get("x-fts-shop") !== "1"
  )
    return error("Invalid origin.", 403);
  if (req.headers.get("content-type") !== "application/json")
    return error("Expected JSON.", 415);
  if (Number(req.headers.get("content-length") ?? Infinity) > 20000)
    return error("Submission too large.", 413);
  try {
    const input = z
        .record(z.string(), z.unknown())
        .parse(await readJSON(req, 20000)),
      act = z.string().parse(input.action);
    const user = await customer(),
      db = database(),
      cfg = await settings();
    const me = user ? { owner: user._id, live } : null;
    if (act === "profile") {
      const cart = me ? await db.collection("shoppers").findOne(me) : null;
      const wallet = me ? await db.collection("wallets").findOne(me) : null;
      const pairs =
        input.slug && cfg.pairsOn
          ? await orders()
              .aggregate([
                {
                  $match: {
                    "items.slug": slug.parse(input.slug),
                    status: live ? "paid" : { $ne: "Cancelled" },
                  },
                },
                { $project: { styles: { $setUnion: ["$items.slug", []] } } },
                { $unwind: "$styles" },
                { $match: { styles: { $ne: input.slug } } },
                { $sortByCount: "$styles" },
                { $limit: 4 },
              ])
              .toArray()
          : [];
      return json({
        member: !!user,
        verified: !!user?.verified,
        saved: cart?.saved || [],
        remind: !!cart?.remind,
        points: Math.max(0, wallet?.points || 0),
        pairs: pairs.map((p) => p._id),
      });
    }
    if (
      !(await allowed(
        req,
        act === "wish"
          ? "wishlist"
          : act === "subscribe"
            ? "signupEmail"
            : "preferences",
      ))
    )
      return error("Please wait a minute and try again.", 429);
    if (
      [
        "subscribe",
        "confirm",
        "leave",
        "alert",
        "remind",
        "cart",
        "restore",
      ].includes(act)
    )
      return json(await preferences(input, user, cfg));
    if (!user || !me) return error("Sign in to continue.", 401);
    if (act === "wish") {
      const ids = z.array(slug).max(150).parse(input.ids);
      const valid = new Set((await products()).map((p) => p.slug));
      const next = ids.filter((x) => valid.has(x));
      const c = db.collection<{
        owner: typeof user._id;
        live: boolean;
        saved: string[];
      }>("shoppers");
      await c.createIndex({ owner: 1, live: 1 }, { unique: true });
      const result = await c.findOneAndUpdate(
        me,
        input.remove === true
          ? { $pull: { saved: { $in: ids } } }
          : { $addToSet: { saved: { $each: next } } },
        { upsert: true, returnDocument: "after" },
      );
      return json({ saved: result?.saved || [] });
    }
    return error("Unknown request.");
  } catch (e) {
    return error(
      e instanceof Error && e.name === "PreferenceError"
        ? e.message
        : "Please check your submission and try again.",
    );
  }
}
