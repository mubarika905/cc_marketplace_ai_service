import { newPassword } from "../password.mjs";
import { landings } from "../commerce";
import { redirects, settings } from "../config";
import { z } from "zod";
import { ObjectId, MongoServerError } from "mongodb";
import { database, transaction } from "../server";
import { allContent } from "../library";
import { derive, members, random } from "../customer";
import { Problem, invalid } from "./auth";
const name = z.string().trim().min(2).max(70);
const slug = z
  .string()
  .max(90)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const schema = z.object({
  kind: z.enum(["category", "blog", "faq", "landing"]),
  title: name,
  body: z.string().trim().min(3).max(16000),
  slug,
  rank: z.number().int().min(0).max(999),
  keyword: z.string().trim().max(100),
  related: z.union([slug, z.literal("")]),
  published: z.boolean(),
  image: z.string().max(1024),
  revision: z.number().int().min(0),
});
const conflict = () =>
  new Problem(409, "This record changed. Refresh before saving.");
export async function publish(input: unknown, create: boolean) {
  const p = schema.parse(input);
  if (
    [
      "home",
      "shop",
      "men",
      "women",
      "admin",
      "account",
      "api",
      "products",
      "blog",
      "faq",
      "login",
      "signup",
      "product",
      "constructor",
    ].includes(p.slug)
  )
    invalid("Choose a different URL.");
  if (
    p.kind === "category" &&
    (["track", "help"].includes(p.slug) ||
      Object.hasOwn(landings, p.slug) ||
      Object.hasOwn(redirects((await settings()).redirects), p.slug))
  )
    invalid("Choose an unused collection URL.");
  if (p.kind === "landing" && (!Object.hasOwn(landings, p.slug) || create))
    invalid("Edit an existing landing page.");
  const all = await allContent();
  const before = all.find((e) => e.kind === p.kind && e.slug === p.slug);
  if (create && before) invalid("That URL is already used.");
  if (!create && (!before || before.revision !== p.revision)) throw conflict();
  if (p.kind === "category" && p.title.length > 36)
    invalid("Keep category names within 36 characters.");
  if (
    p.related &&
    !all.some(
      (e) => e.kind === "category" && e.slug === p.related && e.published,
    )
  )
    invalid("Choose a published category.");
  const db = database(),
    key = p.kind + "/" + p.slug;
  if (
    p.image &&
    p.image !== before?.image &&
    !(await db.collection("adminImages").findOne({ url: p.image }))
  )
    invalid("Upload a photo first.");
  try {
    await transaction(async (session) => {
      const coll = db.collection<typeof p & { _id: string }>("content");
      const document = { ...p, revision: (before?.revision ?? 0) + 1 };
      if (!before?.revision)
        await coll.insertOne({ ...document, _id: key }, { session });
      else if (
        !(
          await coll.updateOne(
            { _id: key, revision: p.revision },
            { $set: document },
            { session },
          )
        ).matchedCount
      )
        throw conflict();
      await db.collection("adminLog").insertOne(
        {
          time: new Date(),
          action: "publish",
          key,
          revision: document.revision,
          published: p.published,
        },
        { session },
      );
    });
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000) throw conflict();
    throw e;
  }
  return { ok: true };
}
export async function users() {
  return members()
    .find(
      {},
      {
        projection: {
          name: 1,
          email: 1,
          username: 1,
          createdAt: 1,
          disabled: 1,
          revision: 1,
        },
      },
    )
    .sort({ _id: -1 })
    .toArray()
    .then((list) =>
      list.map(({ _id, ...u }) => ({ ...u, id: _id.toString() })),
    );
}
export async function manageUser(input: unknown) {
  const p = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      name,
      revision: z.number().int().positive(),
      disabled: z.boolean(),
    })
    .parse(input);
  const id = new ObjectId(p.id);
  await transaction(async (session) => {
    const saved = await members().updateOne(
      { _id: id, revision: p.revision },
      {
        $set: { name: p.name, disabled: p.disabled },
        $inc: { epoch: 1, revision: 1 },
      },
      { session },
    );
    if (!saved.matchedCount) throw conflict();
    await database()
      .collection("customerSessions")
      .deleteMany({ owner: id }, { session });
    await database()
      .collection("adminLog")
      .insertOne(
        { time: new Date(), action: "customer", id, disabled: p.disabled },
        { session },
      );
  });
  return { ok: true };
}
export async function createUser(input: unknown) {
  const p = z
    .object({
      name,
      email: z.string().trim().max(254).email().toLowerCase(),
      username: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/)
        .optional()
        .or(z.literal("")),
      password: newPassword,
    })
    .parse(input);
  const id = new ObjectId();
  const salt = random();
  const password = (await derive(p.password, salt)).toString("hex");
  try {
    await members().createIndex({ email: 1 }, { unique: true });
    await members().createIndex(
      { username: 1 },
      { unique: true, partialFilterExpression: { username: { $type: "string" } } },
    );
    await transaction(async (session) => {
      await members().insertOne(
        {
          _id: id,
          name: p.name,
          email: p.email,
          ...(p.username ? { username: p.username } : {}),
          verified: false,
          disabled: false,
          createdAt: new Date(),
          revision: 1,
          epoch: 1,
          salt,
          password,
        },
        { session },
      );
      await database()
        .collection("adminLog")
        .insertOne(
          { time: new Date(), action: "customerCreated", id },
          { session },
        );
    });
  } catch (e) {
    if (e instanceof MongoServerError && e.code === 11000)
      throw new Problem(
        409,
        "A customer already uses that email address or username.",
      );
    throw e;
  }
  return { ok: true };
}
export async function deleteUser(input: unknown) {
  const p = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      revision: z.number().int().positive(),
    })
    .parse(input);
  const id = new ObjectId(p.id);
  await transaction(async (session) => {
    const removed = await members().deleteOne(
      { _id: id, revision: p.revision },
      { session },
    );
    if (!removed.deletedCount) throw conflict();
    await database()
      .collection("customerSessions")
      .deleteMany({ owner: id }, { session });
    await database().collection("emailCodes").deleteMany({ id }, { session });
    await database()
      .collection("orders")
      .updateMany(
        { customerId: id },
        { $unset: { customerId: "" } },
        { session },
      );
    await database()
      .collection("demoOrders")
      .updateMany(
        { customerId: id },
        { $unset: { customerId: "" } },
        { session },
      );
    await database()
      .collection("adminLog")
      .insertOne({ time: new Date(), action: "customerDeleted", id }, { session });
  });
  return { ok: true };
}
