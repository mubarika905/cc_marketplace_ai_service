import { readJSON } from "@/lib/read-json";
import { url, database, live } from "@/lib/server";
import { customer } from "@/lib/customer";
import { settings } from "@/lib/config";
import { allowed } from "@/lib/limits";
import { artwork } from "@/lib/artwork";
import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
const send = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return send({}, 403);
  if (
    !Number(req.headers.get("content-length")) ||
    Number(req.headers.get("content-length")) > 3100000
  )
    return send({}, 413);
  if (!process.env.MONGODB_URI || !(await settings()).chatOn)
    return send({}, 404);
  try {
    const { body, order, email, art, after } = z
      .object({
        body: z.string().trim().max(1000).default(""),
        order: z.string().max(60).default(""),
        email: z
          .union([z.literal(""), z.string().email().max(180)])
          .default(""),
        art: z.string().default(""),
        after: z.string().max(24).default(""),
      })
      .parse(await readJSON(req, 3100000));
    if (!(await allowed(req, body ? "chat" : "poll")))
      return send({ error: "Please wait a minute." }, 429);
    const jar = await cookies(),
      user = await customer();
    let token = jar.get("fts-chat")?.value;
    if (!token || !/^[a-f0-9]{48}$/.test(token)) {
      token = randomBytes(24).toString("hex");
      jar.set("fts-chat", token, {
        httpOnly: true,
        path: "/api/chat/",
        sameSite: "strict",
        secure: url.startsWith("https"),
        maxAge: 2592000,
      });
    }
    const key = createHash("sha256")
      .update(
        (live ? "live" : "demo") +
          (user ? "account" + user._id : "guest" + token),
      )
      .digest("hex");
    const db = database(),
      threads = db.collection<{
        _id: string;
        updated: Date;
        status: string;
        unread: boolean;
        email: string;
        order: string;
        name: string;
        live: boolean;
      }>("threads"),
      messages = db.collection("chatMessages");
    const thread = await threads.findOne({ _id: key });
    if (thread?.status === "Blocked")
      return send({ error: "Chat unavailable" }, 403);
    if (body) {
      const photo = await artwork(art);
      await threads.updateOne(
        { _id: key },
        {
          $set: {
            live,
            updated: new Date(),
            status: "Open",
            unread: true,
            email: user?.email || email || thread?.email || "",
            name: user?.name || "Guest",
            order: order || thread?.order || "",
          },
        },
        { upsert: true },
      );
      await messages.insertOne({
        key,
        body,
        photo,
        by: "Customer",
        time: new Date(),
      });
    }
    const rows = await messages
      .find({ key }, { projection: { key: 0, photo: 0 } })
      .sort({ _id: -1 })
      .limit(50)
      .toArray();
    return send({
      rows: rows.reverse(),
      status: body ? "Open" : thread?.status,
    });
  } catch {
    return send({ error: "Check your message, email and attachment." }, 400);
  }
}
