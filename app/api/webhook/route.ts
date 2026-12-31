import { confirmed } from "@/lib/credits";
import { database, live } from "@/lib/server";
import { ObjectId } from "mongodb";
import { settleRefund } from "@/lib/admin/manage";
import { mail } from "@/lib/notify";
import { initial } from "@/lib/commerce";
import { notifyOrder } from "@/lib/notify";
import Stripe from "stripe";
import { release } from "@/lib/inventory";
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!live || !secret || !process.env.STRIPE_SECRET_KEY)
    return new Response(null, { status: 503 });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      request.headers.get("stripe-signature") || "",
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.type === "refund.updated" || event.type === "refund.created") {
    const r = event.data.object;
    if (
      r.metadata?.order &&
      ObjectId.isValid(r.metadata.order) &&
      ["succeeded", "failed", "canceled"].includes(r.status || "")
    )
      await settleRefund(
        new ObjectId(r.metadata.order),
        r.id,
        r.status === "succeeded",
        Number(r.metadata.revision),
      );
  }
  if (
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const s = event.data.object;
    if (s.metadata?.order && ObjectId.isValid(s.metadata.order))
      await release(new ObjectId(s.metadata.order), s.id);
  }
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const s = event.data.object;
    if (
      s.payment_status === "paid" &&
      s.metadata?.order &&
      ObjectId.isValid(s.metadata.order)
    ) {
      const result = await database()
        .collection("orders")
        .updateOne(
          {
            _id: new ObjectId(s.metadata.order),
            status: { $in: ["pending", "paid"] },
            $or: [{ session: s.id }, { session: { $exists: false } }],
            total:
              (s.amount_subtotal ?? 0) +
              (s.shipping_cost?.amount_subtotal ?? 0),
          },
          {
            $set: {
              status: "paid",
              session: s.id,
              reserved: false,
              review: false,
              email: s.customer_details?.email,
              shipping: s.collected_information?.shipping_details,
              charged: s.amount_total,
              paymentIntent:
                typeof s.payment_intent === "string"
                  ? s.payment_intent
                  : s.payment_intent?.id,
              tax: s.total_details?.amount_tax || 0,
            },
          },
        );
      if (
        !result.matchedCount &&
        (await database()
          .collection("orders")
          .findOne({ session: s.id, status: "Cancelled" }))
      )
        return Response.json({ received: true });
      if (!result.matchedCount) return new Response(null, { status: 409 });
      const orderId = new ObjectId(s.metadata.order);
      await confirmed(orderId);
      await notifyOrder(orderId, "Payment confirmed");
      if (result.modifiedCount) {
        const db = database(),
          o = await db.collection("orders").findOne({ _id: orderId });
        const cfg = {
          ...initial,
          ...(await db
            .collection<{ _id: string }>("settings")
            .findOne({ _id: "store" })),
        };
        const alerts = [];
        for (const i of o?.items || []) {
          const p = await db.collection("products").findOne({ slug: i.slug });
          const n = (
            i.tone ? p?.tones?.find((t: { id: string }) => t.id === i.tone) : p
          )?.stock?.[i.size];
          if (n <= cfg.lowStock)
            alerts.push(
              i.name + " · " + i.color + " · " + i.size + " · " + n + " left",
            );
        }
        if (alerts.length && cfg.email && cfg.notifyLow)
          await mail(
            cfg.email,
            "Low stock after sale",
            alerts.join("\n"),
            "stock-" + orderId,
          );
      }
    }
  }
  return Response.json({ received: true });
}
