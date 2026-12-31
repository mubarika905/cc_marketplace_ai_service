import { database, live } from "../server";
import { ObjectId } from "mongodb";
import { invalid } from "./auth";
import { z } from "zod";
export async function chat(input: Record<string, unknown>) {
  const db = database(),
    threads = db.collection<{
      _id: string;
      status: string;
      updated: Date;
      unread: boolean;
      live: boolean;
      email: string;
      order: string;
      name: string;
    }>("threads"),
    messages = db.collection("chatMessages");
  const { key, body, status, page, q, photo } = z
    .object({
      key: z.string().max(64).default(""),
      body: z.string().trim().max(1000).default(""),
      status: z.enum(["Open", "Pending", "Resolved", "Blocked"]).optional(),
      page: z.number().int().min(0).default(0),
      q: z.string().max(100).default(""),
      photo: z.string().max(24).default(""),
    })
    .parse(input);
  if (!key) {
    const re = new RegExp(q.replace(/[^a-z0-9@ -]/gi, "."), "i");
    return threads
      .find({
        live,
        $or: [{ name: re }, { email: re }, { order: re }, { status: re }],
      })
      .sort({ updated: -1 })
      .skip(page * 20)
      .limit(21)
      .toArray();
  }
  if (!(await threads.findOne({ _id: key, live }))) invalid("Chat unavailable");
  if (photo)
    return {
      photo: (await messages.findOne({ key, _id: new ObjectId(photo) }))?.photo,
    };
  if (body)
    await messages.insertOne({ key, body, by: "Support", time: new Date() });
  await threads.updateOne(
    { _id: key },
    {
      $set: {
        unread: false,
        ...(status ? { status } : {}),
        ...(body ? { updated: new Date(), status: "Pending" } : {}),
      },
    },
  );
  return (
    await messages
      .aggregate([
        { $match: { key } },
        { $sort: { _id: -1 } },
        { $limit: 100 },
        {
          $project: {
            body: 1,
            time: 1,
            by: 1,
            attached: {
              $gt: [{ $strLenBytes: { $ifNull: ["$photo", ""] } }, 0],
            },
          },
        },
      ])
      .toArray()
  ).reverse();
}
