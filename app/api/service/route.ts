import { Binary } from "mongodb";
import sharp from "sharp";
import { readJSON } from "@/lib/read-json";
import { z } from "zod";
import { customer } from "@/lib/customer";
import { database, url, live } from "@/lib/server";
import { settings } from "@/lib/config";
import {
  orders,
  consume,
  issueMail,
  hashToken,
  newKey,
  mail,
  notifyOrder,
} from "@/lib/notify";
import { allowed } from "@/lib/limits";
import { reviews } from "@/lib/reviews";
const out = (v: object, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  const form =
    req.headers.get("content-type")?.startsWith("multipart/form-data;") &&
    req.headers.get("x-fts-review") === "1";
  if (
    req.headers.get("origin") !== new URL(url).origin ||
    (!form && req.headers.get("content-type") !== "application/json")
  )
    return out({ error: "Invalid origin." }, 403);
  if (!process.env.MONGODB_URI)
    return out({ error: "Order service offline." }, 503);
  if (
    Number(req.headers.get("content-length") ?? Infinity) >
      (form ? 3200000 : 9000) ||
    !(await allowed(req, "service"))
  )
    return out({ error: "Please try again later." }, 429);
  try {
    const input: Record<string, unknown> = form
        ? { ...Object.fromEntries(await req.formData()), action: "review" }
        : ((await readJSON(req, 9000)) as Record<string, unknown>),
      db = database();
    const email = z.string().trim().email().max(254).toLowerCase();
    if (input.action === "contact") {
      const p = z
        .object({
          email,
          name: z.string().trim().min(2).max(90),
          message: z.string().trim().min(5).max(2500),
        })
        .parse(input);
      const { insertedId } = await db
        .collection("support")
        .insertOne({ ...p, createdAt: new Date(), closed: false });
      const s = await settings();
      if (s.email)
        await mail(
          s.email,
          "New customer question",
          p.email + "\n" + p.message,
          "help-" + insertedId,
        );
      return out({ message: "Thanks. Your message has been saved." });
    }
    if (input.action === "track") {
      const p = email.parse(input.email);
      const order = await orders().findOne({
        code: z.string().trim().max(35).parse(input.code).toUpperCase(),
      });
      if (order?.email?.toLowerCase() === p)
        await issueMail(p, "track", order._id);
      return out({
        message:
          "If the order and email match, we’ll send a private link. It expires in 15 minutes.",
      });
    }
    if (input.action === "open") {
      const c = await consume(input.token, "track"),
        order = c && (await orders().findOne({ _id: c.id }));
      if (!order) return out({ error: "Request a new tracking link." }, 401);
      const access = newKey();
      await db.collection("emailCodes").insertOne({
        hash: hashToken(access),
        origin: new URL(url).origin,
        kind: "access",
        id: order._id,
        expires: new Date(Date.now() + 900000),
      });
      const cfg = await settings();
      return out({
        access,
        order: {
          code: order.code,
          items: order.items,
          total: order.charged ?? order.total,
          tracking: order.tracking,
          pointsUsed: order.pointsUsed,
          giftUsed: order.giftUsed,
          earned: order.earned,
          reviewsOn: cfg.reviewsOn,
          photosOn: cfg.photosOn,
          carrier: order.carrier,
          request: order.request,
          status: order.status || "demo",
          fulfillment: order.fulfillment || "New",
          refunded: order.refunded,
        },
      });
    }
    const user = await customer();
    const guest =
      typeof input.access === "string"
        ? await db.collection("emailCodes").findOne({
            hash: hashToken(input.access),
            origin: new URL(url).origin,
            kind: "access",
            expires: { $gt: new Date() },
          })
        : null;
    if (!guest && !user)
      return out({ error: "Sign in or request a tracking link." }, 401);
    const order = await orders().findOne({
      code: z.string().max(35).parse(input.code),
      ...(guest ? { _id: guest.id } : { customerId: user!._id }),
    });
    if (!order) return out({ error: "Order unavailable." }, 404);
    if (input.action === "review") {
      const review = z
        .object({
          slug: z.string().min(1).max(90),
          stars: z.coerce.number().int().min(1).max(5),
          fit: z.enum(["Small", "True to size", "Large"]),
          text: z.string().trim().min(5).max(800),
        })
        .parse(input);
      if (
        (live ? order.status !== "paid" : order.status === "Cancelled") ||
        !order.items.some((item: { slug: string }) => item.slug === review.slug)
      )
        return out(
          { error: "Choose a product from a completed purchase." },
          403,
        );
      const cfg = await settings();
      const outError = (error: string) => out({ error }, 400);
      if (!cfg.reviewsOn) return outError("Reviews are paused.");
      let bytes: Buffer | undefined;
      if (input.photo instanceof File && input.photo.size) {
        if (!cfg.photosOn || input.photo.size > 3000000)
          return outError("Use a photo under 3 MB.");
        try {
          const file = sharp(Buffer.from(await input.photo.arrayBuffer()), {
            limitInputPixels: 16000000,
            failOn: "error",
          });
          const meta = await file.metadata();
          if (
            !["jpeg", "webp", "png"].includes(meta.format) ||
            (meta.pages && meta.pages > 1)
          )
            throw Error();
          bytes = await file
            .rotate()
            .resize(900, 900, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 76 })
            .toBuffer();
        } catch {
          return outError("Choose a valid JPEG, PNG or WebP photo.");
        }
      }

      const _id = order._id.toString() + ":" + review.slug;
      const result = await reviews().updateOne(
        { _id },
        {
          $setOnInsert: {
            ...review,
            ...(bytes
              ? { bytes: new Binary(bytes), photo: crypto.randomUUID() }
              : {}),
            status: "pending",
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
      if (!result.upsertedCount)
        return out(
          { error: "This item has already been reviewed for this order." },
          409,
        );
      return out({ message: "Thank you. Your review is awaiting moderation." });
    }
    if (input.action === "request") {
      const p = z
        .object({
          kind: z.enum(["Return", "Exchange", "Cancellation"]),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(input);
      if (
        order.refundPending ||
        order.refunded >= (order.charged ?? order.total) ||
        (live && order.status !== "paid") ||
        order.status === "Cancelled" ||
        (p.kind === "Cancellation" &&
          ["Shipped", "Delivered"].includes(order.fulfillment))
      )
        return out({ error: "Please contact support for this order." }, 409);
      const result = await orders().updateOne(
        {
          _id: order._id,
          revision: order.revision ?? { $exists: false },
          request: { $exists: false },
        },
        {
          $set: { request: { ...p, status: "Requested", time: new Date() } },
          $inc: { revision: 1 },
        },
      );
      if (!result.modifiedCount)
        return out({ error: "A request already exists." }, 409);
      await notifyOrder(order._id, p.kind + " requested");
      const s = await settings();
      if (s.email)
        await mail(
          s.email,
          p.kind + " requested · " + order.code,
          "Review the customer request in Orders.",
          "request-" + order._id,
        );
      return out({
        message: "Request received. Check your order for updates.",
      });
    }
    return out({ error: "Unknown request." }, 400);
  } catch (e) {
    return out(
      {
        error:
          e instanceof z.ZodError
            ? "Please check your details."
            : "Unable to complete this request.",
      },
      400,
    );
  }
}
