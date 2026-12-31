import { settings } from "../config";
import { notifyOrder, mail } from "../notify";
import { z } from "zod";
import {createHash} from "node:crypto";
import sharp from "sharp";
import { v2 as cloud } from "cloudinary";
import { ObjectId, MongoServerError } from "mongodb";
import { database, live, transaction } from "../server";
import { allContent } from "../library";
import { users } from "./publish";
import { sizes, stages, Style } from "./model";
import { localDemo, invalid, Problem } from "./auth";
const text = (n: number) => z.string().trim().min(1).max(n);
const revision = z.number().int().nonnegative();
const shape = z.string().regex(/^#[0-9a-f]{6}$/i);
const style = z.object({
  sku: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{0,52}$/)
    .optional(),
  barcode: z
    .string()
    .trim()
    .regex(/^[0-9]{0,14}$/)
    .optional(),
  hex: shape.optional(),
  cost: z.number().min(0).max(99999).optional(),
  sale: z.number().min(0).max(99999).multipleOf(0.01).optional(),
  fabric: z.string().max(150).optional(),
  gsm: z.number().int().min(0).max(2000).optional(),
  fit: z.string().max(120).optional(),
  modelFit: z.string().trim().max(120).optional(),
  chart: z.string().max(1800).optional(),
  care: z.string().max(600).optional(),
  metaTitle: z.string().max(100).optional(),
  metaDescription: z.string().max(240).optional(),
  alt: z.string().max(150).optional(),
  tones: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z0-9-]{1,36}$/),
        color: text(48),
        hex: shape,
        gallery: z.array(text(1024)).min(1).max(5),
        stock: z.record(
          z.enum(["XS", "S", "M", "L", "XL", "XXL"]),
          z.number().int().min(0).max(99999),
        ),
      }),
    )
    .max(15)
    .optional(),
  slug: text(90).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: text(110),
  gender: z.enum(["Men", "Women"]),
  category: text(90),
  color: text(48),
  description: text(1600),
  price: z
    .number()
    .min(1)
    .max(99999)
    .refine((v) => Math.round(v * 100) / 100 === v),
  stock: z.record(
    z.enum(["XS", "S", "M", "L", "XL", "XXL"]),
    z.number().int().min(0).max(99999),
  ),
  gallery: z.array(text(1024)).min(1).max(5),
  active: z.boolean(),
  approved: z.boolean(),
  revision,
});
const orders = () => database().collection(live ? "orders" : "demoOrders");
const products = () => database().collection<Style>("products");
function checkVersion(v: number) {
  return v
    ? { revision: v }
    : { $or: [{ revision: 0 }, { revision: { $exists: false } }] };
}
function conflict(): never {
  throw new Problem(
    409,
    "This record changed. Refresh and reopen it before saving.",
  );
}
export async function orderDesign(id: unknown) {
  const _id = new ObjectId(z.string().regex(/^[a-f0-9]{24}$/).parse(id));
  const order = await orders().findOne({_id}, {projection:{design:1,team:1,teamPlacement:1}});
  if (!order?.design) throw new Problem(404, "Order design unavailable.");
  return {design:order.design,team:order.team,teamPlacement:order.teamPlacement};
}

export async function readData(cursor: unknown) {
  const page = await orders()
    .find(
      cursor
        ? {
            _id: {
              $lt: new ObjectId(
                z
                  .string()
                  .regex(/^[a-f0-9]{24}$/)
                  .parse(cursor),
              ),
            },
          }
        : {},
    )
    .project({"design.art":0})
    .sort({ _id: -1 })
    .limit(51)
    .toArray();
  const list = await products().find({}).sort({ name: 1 }).toArray();
  return {
    demo: !live,
    config: await settings(),
    media: (
      await database()
        .collection("adminImages")
        .find({trashed:{$ne:true}}, { projection: { url: 1 } })
        .sort({ _id: -1 })
        .toArray()
    ).map((row) => row.url),
    entries: await allContent(),
    users: await users(),
    local: localDemo,
    products: list.map((p) => ({
      sku: p.sku,
      barcode: p.barcode,
      hex: p.hex,
      sale: p.sale,
      cost: p.cost,
      fabric: p.fabric,
      fit: p.fit,
      modelFit: p.modelFit,
      gsm: p.gsm,
      care: p.care,
      chart: p.chart,
      tones: p.tones,
      metaTitle: p.metaTitle,
      metaDescription: p.metaDescription,
      alt: p.alt,
      slug: p.slug,
      name: p.name,
      price: p.price,
      gender: p.gender,
      category: p.category,
      color: p.color,
      description: p.description,
      stock: Object.fromEntries(sizes.map((s) => [s, p.stock?.[s] ?? 0])),
      image: p.image,
      gallery: p.gallery?.length ? p.gallery : [p.image],
      revision: p.revision ?? 0,
      active: !!p.active,
      approved: !!p.approved,
    })),
    next: page.length > 50 ? page[49]._id.toString() : undefined,
    orders: page.slice(0, 50).map((o) => {
      const a = o.shipping?.address;
      return {
        id: o._id.toString(),
        customerId: o.customerId?.toString(),
        code: o.code || "#" + o._id.toString().slice(-8).toUpperCase(),
        createdAt: o.createdAt,
        items: o.items,
        hasDesign: !!o.design,
        status:
          o.status === "Cancelled"
            ? "Cancelled"
            : live
              ? o.review
                ? "review"
                : o.status
              : "demo",
        carrier: o.carrier,
        service: o.service,
        refunded: o.refunded,
        refundPending: o.refundPending,
        request: o.request,
        discount: o.discount,
        pointsUsed: o.pointsUsed,
        giftUsed: o.giftUsed,
        earned: o.earned,
        shippingCost: o.shippingCost,
        tax: o.tax,
        fulfillment: o.fulfillment || "New",
        email: o.email,
        total: o.charged ?? o.total,
        address: a
          ? [
              o.shipping.name,
              a.line1,
              a.line2,
              a.city,
              a.state,
              a.postal_code,
              a.country,
            ]
              .filter(Boolean)
              .join(", ")
          : undefined,
        tracking: o.tracking,
        note: o.note,
        revision: o.revision ?? 0,
      };
    }),
  };
}
export async function saveProduct(input: unknown, create: boolean) {
  const p = style.parse(input);
  const current = await products().findOne({ slug: p.slug });
  if (
    !(await allContent()).some(
      (e) =>
        e.kind === "category" &&
        e.slug === p.category &&
        (e.published || current?.category === e.slug),
    )
  )
    invalid("Choose an available category.");
  if (create && current) invalid("This product URL is taken.");
  if (!create && (!current || (current.revision ?? 0) !== p.revision))
    conflict();
  if (p.sale && (p.sale >= p.price || p.sale < 1))
    invalid("Sale price must be at least $1 and below the regular price.");
  const variants = p.tones || [];
  if (
    new Set(variants.map((t) => t.id)).size !== variants.length ||
    new Set(
      [p.color, ...variants.map((t) => t.color)].map((c) => c.toLowerCase()),
    ).size !==
      variants.length + 1
  )
    invalid("Use a distinct name for every color.");
  if (p.sku) p.sku = p.sku.toUpperCase();
  if (
    p.sku &&
    (await products().findOne({ sku: p.sku, slug: { $ne: p.slug } }))
  )
    invalid("SKU already in use.");
  const allowed = new Set([
    ...(current?.gallery || []),
    ...(current?.tones?.flatMap((t) => t.gallery) || []),
  ]);
  if (current?.image) allowed.add(current.image);
  if (new Set(p.gallery).size !== p.gallery.length)
    invalid("Use each image once.");
  for (const src of [...p.gallery, ...variants.flatMap((t) => t.gallery)])
    if (
      !allowed.has(src) &&
      !(await database().collection("adminImages").findOne({ url: src }))
    )
      invalid("Upload this photo first.");
  const doc = {
    ...p,
    image: p.gallery[0],
    sizes,
    revision: create ? 1 : p.revision + 1,
  };
  try {
    await transaction(async (session) => {
      if (
        current?.tones?.some((t) => !variants.some((v) => v.id === t.id)) &&
        (await database()
          .collection("orders")
          .findOne(
            {
              "items.slug": p.slug,
              $or: [
                { reserved: true },
                { status: "paid", fulfillment: { $in: ["New", "Packing"] } },
              ],
            },
            { session },
          ))
      )
        invalid("Wait for pending reservations before removing a color.");
      if (create) await products().insertOne(doc, { session });
      else {
        const result = await products().updateOne(
          { slug: p.slug, ...checkVersion(p.revision) },
          { $set: doc },
          { session },
        );
        if (!result.matchedCount) conflict();
      }
      await database()
        .collection("adminLog")
        .insertOne(
          {
            time: new Date(),
            action: create ? "create" : "edit",
            slug: p.slug,
            revision: doc.revision,
            price: p.price,
            stock: p.stock,
            previous: current?.stock,
            colors: variants.map((v) => ({ color: v.color, stock: v.stock })),
            active: p.active,
            approved: p.approved,
          },
          { session },
        );
    });
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000) conflict();
    throw e;
  }
  const config = await settings();
  if (
    config.notifyLow &&
    config.email &&
    p.active &&
    [p.stock, ...variants.map((v) => v.stock)].some((stock) =>
      Object.values(stock).some((n) => n <= config.lowStock),
    )
  )
    await mail(
      config.email,
      "Low stock · " + p.name,
      "Review size inventory in the dashboard.",
      "low-" + p.slug + "-" + doc.revision,
    );
  return { ok: true };
}
export async function saveOrder(input: unknown) {
  const p = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      revision,
      fulfillment: z.enum(stages),
      carrier: z.enum(["USPS", "UPS", "FedEx", "DHL", "Other"]).optional(),
      tracking: z.string().trim().max(100),
      note: z.string().trim().max(1000),
    })
    .parse(input);
  const id = new ObjectId(p.id);
  await transaction(async (session) => {
    const row = await orders().findOne(
      { _id: id, ...checkVersion(p.revision) },
      { session },
    );
    if (!row) conflict();
    if (
      row.status === "Cancelled" ||
      row.refundPending ||
      (row.refunded && row.refunded >= (row.charged ?? row.total))
    )
      invalid("Order is closed or refund pending.");
    const before = row.fulfillment || "New";
    if (live && row.status !== "paid" && p.fulfillment !== before)
      invalid("Only paid orders can be fulfilled.");
    if (
      ![0, 1].includes(stages.indexOf(p.fulfillment) - stages.indexOf(before))
    )
      invalid("Move one fulfillment step at a time.");
    if (live && ["Shipped", "Delivered"].includes(p.fulfillment) && !p.tracking)
      invalid("Add a tracking number before shipping.");
    await orders().updateOne(
      { _id: id },
      {
        $set: {
          carrier: p.carrier || "Other",
          tracking: p.tracking,
          note: p.note,
          fulfillment: p.fulfillment,
        },
        $inc: { revision: 1 },
      },
      { session },
    );
    await database().collection("adminLog").insertOne(
      {
        time: new Date(),
        action: "order",
        id,
        live,
        from: before,
        to: p.fulfillment,
      },
      { session },
    );
  });
  if (["Packing", "Shipped", "Delivered"].includes(p.fulfillment))
    await notifyOrder(id, p.fulfillment);
  return { ok: true };
}
export async function upload(bytes: Buffer) {
  const input = sharp(bytes, { limitInputPixels: 20000000, failOn: "error" });
  let file: Buffer;
  try {
    const m = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(m.format) || (m.pages ?? 1) > 1)
      throw Error();
    file = await input
      .rotate()
      .resize({
        width: 1600,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    invalid("Choose a valid JPEG, PNG or WebP under 20 megapixels.");
  }
  const id = new ObjectId();
  let url: string;
  if (localDemo) url = "/api/images/" + id.toString() + "/";
  else {
    const {
      CLOUDINARY_CLOUD_NAME: cloud_name,
      CLOUDINARY_API_KEY: api_key,
      CLOUDINARY_API_SECRET: api_secret,
    } = process.env;
    if (!cloud_name || !api_key || !api_secret)
      throw new Problem(503, "Configure image hosting first.");
    cloud.config({ cloud_name, api_key, api_secret, secure: true });
    url = await new Promise<string>((resolve, reject) =>
      cloud.uploader
        .upload_stream(
          {
            public_id: "fittracksuite/" + id.toString(),
            resource_type: "image",
            overwrite: false,
          },
          (err, result) =>
            result && !err
              ? resolve(result.secure_url)
              : reject(Error("Upload failed")),
        )
        .end(file),
    );
  }
  await database()
    .collection("adminImages")
    .insertOne({
      _id: id,
      url,
      createdAt: new Date(),
      fileSize:file.length,digest:createHash("sha256").update(file).digest("hex"),dimensions:await sharp(file).metadata().then(m=>m.width+" × "+m.height),
      ...(localDemo ? { bytes: file } : {}),
    });
  return { url };
}
