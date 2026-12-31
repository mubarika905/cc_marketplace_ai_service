import { readJSON } from "@/lib/read-json";
import { database, live, products, url } from "@/lib/server";
import { parseCart } from "@/lib/shop";
import { editors, editorFor, suitProduct, matchesProduct, matchesTeamCart, designSchema, designLimit, colorName, teamSchema, teamPlacementSchema, type TeamMember } from "@/lib/hoodie";
import { transaction } from "@/lib/server";
import {
  prepareCredit,
  BalanceError,
  hold,
  postSale,
  ensureWallets,
} from "@/lib/credits";
import { offerPrice } from "@/lib/offers";
import { pick, sku } from "@/lib/commerce";
import { settings } from "@/lib/config";
import { notifyOrder } from "@/lib/notify";
import Stripe from "stripe";
import { customer } from "@/lib/customer";
import { reserve, release, Unavailable } from "@/lib/inventory";
import { allowed } from "@/lib/limits";
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  if (
    (live || process.env.MONGODB_URI) &&
    request.headers.get("origin") !== new URL(url).origin
  )
    return new Response(null, { status: 403 });
  if (!(await allowed(request, "checkout")))
    return new Response(null, { status: 429 });
  const custom = request.headers.get("x-custom-design")==="1" || request.headers.get("x-custom-hoodie")==="1";
  const limit = custom ? designLimit + 24000 : 24000;
  if (Number(request.headers.get("content-length") || 0) > limit)
    return new Response(null, { status: 413 });
  const catalog = await products();
  let cart: ReturnType<typeof parseCart>, expected, payload, design: ReturnType<typeof designSchema.parse> | undefined, team: TeamMember[] | undefined, teamPlacement: "Front" | "Back" = "Back";
  try {
    payload = (await readJSON(request, limit)) as Record<string, unknown>;
    cart = parseCart(payload.cart, catalog);
    if(custom || payload.design !== undefined) {
      team = payload.team === undefined ? undefined : teamSchema.parse(payload.team);
      teamPlacement = teamPlacementSchema.parse(payload.teamPlacement ?? "Back");
      if(!team?.length && cart.length!==1) throw Error();
      const product=catalog.find(p=>p.slug===cart[0].slug);
      design=designSchema.parse(payload.design);
      if(!product || product.category!==(suitProduct(product.slug)?.category??editors[editorFor(product.slug,product.category)].category)) throw Error();
      if(!matchesProduct(product.slug,design,product.category)) throw Error();
      if(team?.length) {
        if(team.some(member=>!product.sizes.includes(member.size))) throw Error();
        if(!matchesTeamCart(team,cart,product.slug)) throw Error();
      }
    }
    expected = payload.expectedTotal;
  } catch {
    return Response.json(
      { error: "Check your bag and sizes." },
      { status: 400 },
    );
  }
  const primary=design?.garment==="Tracksuit"?design.top:design;
  const items = cart.map((line) => {
    const p = pick(
      catalog.find((p) => p.slug === line.slug),
      line.tone,
    )!;
    return {
      ...line,
      sku: sku(p, line.tone || "", line.size),
      name: primary ? `Custom ${p.name} · ${primary.garment} · ${primary.finish}` : p.name,
      color: primary ? colorName("Body" in primary.colors ? primary.colors.Body : primary.colors["Left leg"]) : p.color,
      cents: Math.round(p.price * 100),
    };
  });
  const buyer = await customer();
  const config = await settings();
  const subtotal = items.reduce((n, p) => n + p.cents * p.qty, 0);
  const coupon =
    typeof payload.coupon === "string"
      ? payload.coupon.trim().toUpperCase()
      : "";
  const express = !!payload.express && !!config.expressFee;
  const pricing = offerPrice(config, items, coupon, express);
  if (coupon && !pricing.matched)
    return Response.json(
      { error: "This code is invalid, expired or below the minimum." },
      { status: 422 },
    );
  let credits;
  try {
    credits = await prepareCredit(
      config,
      buyer?._id,
      payload,
      subtotal - pricing.discount,
    );
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof BalanceError ? e.message : "Unable to verify credit.",
      },
      { status: 422 },
    );
  }
  const { giftUsed, pointsUsed } = credits;
  pricing.due -= giftUsed + pointsUsed;
  if (payload.quote === true)
    return Response.json(
      {
        ...pricing,
        ...(giftUsed || pointsUsed ? { giftUsed, pointsUsed } : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  if (buyer && credits.earned) await ensureWallets();
  const costs = process.env.MONGODB_URI
    ? await database()
        .collection("products")
        .find(
          { slug: { $in: items.map((i) => i.slug) } },
          { projection: { slug: 1, cost: 1 } },
        )
        .toArray()
    : [];
  const units = items.map(
    (i) => Math.round(costs.find((p) => p.slug === i.slug)?.cost * 100) * i.qty,
  );
  const order = {
    ...(units.every(Number.isFinite)
      ? { costTotal: units.reduce((a, b) => a + b, 0) }
      : {}),
    code: "FTS-" + crypto.randomUUID().slice(0, 13).toUpperCase(),
    subtotal,
    ...credits,
    discount: pricing.discount + giftUsed + pointsUsed,
    shippingCost: pricing.shipping,
    service: express ? "Express" : "Standard",
    coupon: pricing.matched ? coupon : "",
    ...(buyer ? { customerId: buyer._id, customerName: buyer.name } : {}),
    items,
    ...(design ? {design, designVersion:1, ...(team?.length ? { team, teamPlacement } : {})} : {}),
    createdAt: new Date(),
    total: pricing.due,
  };
  if (
    (live || expected !== undefined || giftUsed || pointsUsed) &&
    expected !== order.total
  )
    return new Response(null, { status: 409 });
  if (!live) {
    if (design && !process.env.MONGODB_URI)
      return Response.json({error:"Custom orders require a database. Your design is still saved in this tab."},{status:503});
    const code = "DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    if (process.env.MONGODB_URI) {
      const email =
        buyer?.email ||
        (typeof payload.email === "string" &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)
          ? payload.email.slice(0, 254)
          : "");
      let result;
      try {
        result = await transaction(async (session) => {
          await hold(order, session);
          await postSale(order, session);
          return database()
            .collection("demoOrders")
            .insertOne({ ...order, email, code, rewarded: true }, { session });
        });
      } catch (e) {
        return Response.json(
          {
            error:
              e instanceof BalanceError
                ? e.message
                : "Could not create the order.",
          },
          { status: e instanceof BalanceError ? 409 : 503 },
        );
      }
      if (email) await notifyOrder(result.insertedId, "Demo order received");
    }
    return Response.json({ code });
  }
  if (
    !process.env.STRIPE_SECRET_KEY ||
    !process.env.STRIPE_WEBHOOK_SECRET ||
    !process.env.SITE_URL
  )
    return new Response(null, { status: 503 });
  if (!process.env.SITE_URL.startsWith("https://"))
    return new Response(null, { status: 503 });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const orders = database().collection("orders");
  let insertedId;
  try {
    insertedId = await reserve(order);
  } catch (e) {
    return new Response(null, {
      status: e instanceof Unavailable || e instanceof BalanceError ? 409 : 503,
    });
  }
  let session;
  try {
    session = await stripe.checkout.sessions.create(
      {
        expires_at: Math.floor(Date.now() / 1000) + 1860,
        allowed_payment_method_types: ["card"],
        mode: "payment",
        shipping_address_collection: { allowed_countries: ["US"] },
        automatic_tax: { enabled: config.tax },
        ...(buyer ? { customer_email: buyer.email } : {}),
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              fixed_amount: { amount: pricing.shipping, currency: "usd" },
              display_name: order.service + " delivery",
            },
          },
        ],
        metadata: { order: insertedId.toString() },
        line_items: order.discount
          ? [
              {
                quantity: 1,
                price_data: {
                  currency: "usd",
                  unit_amount: subtotal - order.discount,
                  product_data: {
                    name: "YourTracksuit · " + order.code,
                    description: items
                      .map(
                        (p) =>
                          p.name + " " + p.color + " " + p.size + " × " + p.qty,
                      )
                      .join(", ")
                      .slice(0, 450),
                  },
                },
              },
            ]
          : items.map((p) => ({
              quantity: p.qty,
              price_data: {
                currency: "usd",
                unit_amount: p.cents,
                product_data: {
                  name: p.name + " / " + p.color + " / " + p.size,
                },
              },
            })),
        success_url: new URL("/?session_id={CHECKOUT_SESSION_ID}", url).href
          .replace("%7B", "{")
          .replace("%7D", "}"),
        cancel_url: new URL(design ? editors[editorFor(cart[0].slug,catalog.find(p=>p.slug===cart[0].slug)?.category)].checkout : "/?bag=open", url).href,
      },
      { idempotencyKey: insertedId.toString() },
    );
  } catch (e) {
    // A network timeout can still leave an active checkout. Never release an uncertain payment.
    if (
      e instanceof Stripe.errors.StripeInvalidRequestError ||
      e instanceof Stripe.errors.StripeAuthenticationError
    )
      await release(insertedId);
    else
      await orders.updateOne({ _id: insertedId }, { $set: { review: true } });
    return new Response(null, { status: 503 });
  }
  await orders.updateOne(
    { _id: insertedId },
    { $set: { session: session.id } },
  );
  return Response.json({ url: session.url });
}
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!live || !id?.startsWith("cs_"))
    return new Response(null, { status: 400 });
  const order = await database().collection("orders").findOne({ session: id });
  return Response.json(
    {
      paid: order?.status === "paid",
      ...(order?.status === "paid"
        ? {
            code: order.code,
            value: order.charged ?? order.total,
            items: order.items.map(
              (p: { slug: string; qty: number; cents: number }) => ({
                item_id: p.slug,
                quantity: p.qty,
                price: p.cents / 100,
              }),
            ),
          }
        : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
