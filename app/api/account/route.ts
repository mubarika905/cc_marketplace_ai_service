import { newPassword, passwordMessage } from "@/lib/password.mjs";
import { after } from "next/server";
import {
  issueMail,
  consume,
  emailEnabled,
  localMailEnabled,
  orders,
} from "@/lib/notify";
import { settings } from "@/lib/config";
import { z } from "zod";
import { ObjectId, MongoServerError } from "mongodb";
import { database, url, preview } from "@/lib/server";
import {
  begin,
  end,
  customer,
  derive,
  matches,
  digest,
  random,
  members,
  secure,
  PasswordBusy,
} from "@/lib/customer";
import { accountAllowed, allowed } from "@/lib/limits";

const site = new URL(url);
const reply = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
const err = (error: string, status = 400) => reply({ error }, status);
const slowDown = () => err("Too many attempts. Try again in a minute.", 429);
const signIn = () =>
  reply({ error: "Sign in to view your account.", signedOut: true }, 401);
const password = newPassword;
const email = z.string().trim().max(254).email().toLowerCase();
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/)
  .or(z.literal(""))
  .optional();
const identifier = z.string().trim().min(1).max(254).toLowerCase();
const name = z
  .string()
  .trim()
  .min(2)
  .max(70)
  .regex(/^[^\p{Cc}]+$/u);
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
// Strip extra fields. Only these typed scalars can enter a MongoDB query or update.
const request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("me") }),
  z.object({ action: z.literal("orderDesign"), id: z.string().regex(/^[a-f0-9]{24}$/) }),
  z.object({ action: z.literal("logout") }),
  z.object({ action: z.literal("signup"), email, username, name, password }),
  z.object({
    action: z.literal("login"),
    identifier: identifier.optional(),
    email: email.optional(),
    password: z.string().min(1),
  }),
  z.object({ action: z.literal("forgot"), email }),
  z.object({ action: z.literal("resend") }),
  z.object({ action: z.literal("verify"), token }),
  z.object({ action: z.literal("reset"), token, password }),
  z.object({ action: z.literal("change"), current: z.string().min(1), password }),
]);

const maxBytes = 8192;
class TooLarge extends Error {}
async function readInput(req: Request) {
  if (Number(req.headers.get("content-length")) > maxBytes)
    throw new TooLarge();
  const reader = req.body?.getReader();
  if (!reader) throw new SyntaxError();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new TooLarge();
    }
    chunks.push(value);
  }
  return request.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
}

let indexes: Promise<unknown> | undefined;
async function ensureIndexes() {
  const db = database();
  const sessions = db.collection("customerSessions");
  indexes ??= Promise.all([
    members().createIndex({ email: 1 }, { unique: true }),
    members().createIndex(
      { username: 1 },
      { unique: true, partialFilterExpression: { username: { $type: "string" } } },
    ),
    sessions.createIndex({ hash: 1 }, { unique: true }),
    sessions.createIndex({ owner: 1 }),
    sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db
      .collection("requestLimits")
      .createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db.collection("emailCodes").createIndex({ id: 1, kind: 1 }),
    orders().createIndex({ customerId: 1, _id: -1 }),
  ]).catch((e) => {
    indexes = undefined;
    throw e;
  });
  await indexes;
}

async function account(notice?: string) {
  const row = await customer();
  if (!row) return notice ? reply({ notice }) : signIn();
  const cfg = await settings();
  const history = await orders()
    .find(
      { customerId: row._id },
      {
        projection: {
          items: 1,
          "design.garment": 1,
          code: 1,
          createdAt: 1,
          fulfillment: 1,
          status: 1,
          total: 1,
          charged: 1,
          tracking: 1,
          pointsUsed: 1,
          giftUsed: 1,
          earned: 1,
          carrier: 1,
          request: 1,
          refunded: 1,
        },
      },
    )
    .sort({ _id: -1 })
    .limit(50)
    .toArray();

  return reply({
    verified: !!row.verified,
    name: row.name,
    email: row.email,
    username: row.username,
    notice,
    orders: history.map((o) => ({
      id: o._id.toString(),
      hasDesign: !!o.design?.garment,
      code: o.code || "#" + o._id.toString().slice(-8).toUpperCase(),
      createdAt: o.createdAt,
      items: o.items,
      total: o.charged ?? o.total,
      tracking: o.tracking,
      pointsUsed: o.pointsUsed,
      giftUsed: o.giftUsed,
      earned: o.earned,
      reviewsOn: cfg.reviewsOn,
      photosOn: cfg.photosOn,
      carrier: o.carrier,
      request: o.request,
      refunded: o.refunded,
      fulfillment: o.fulfillment || "New",
      status: o.status || "demo",
    })),
  });
}

async function handle(req: Request) {
  const input = await readInput(req);
  if (input.action === "logout") {
    await end();
    return reply({ ok: true });
  }
  if (input.action === "me") return account();
  if (input.action === "orderDesign") {
    const member = await customer();
    if (!member) return signIn();
    const order = await orders().findOne(
      { _id: new ObjectId(input.id), customerId: member._id },
      { projection: { design: 1 } },
    );
    if (!order?.design) return err("Design unavailable.", 404);
    return reply({ design: order.design });
  }
  await ensureIndexes();
  if (!(await allowed(req, "customer"))) return slowDown();
  if (
    input.action === "login" &&
    !(await accountAllowed("login", input.identifier || input.email || ""))
  )
    return slowDown();
  if (
    input.action === "signup" &&
    !(await accountAllowed("signup", input.email))
  )
    return slowDown();
  if (
    input.action === "forgot" &&
    !(await accountAllowed("forgot", input.email))
  )
    return slowDown();

  if (input.action === "forgot") {
    const member = await members().findOne(
      { email: input.email, disabled: false },
      { projection: { _id: 1, epoch: 1 } },
    );
    // Keep remote delivery latency out of the account lookup response.
    if (member) {
      const send = () =>
        issueMail(input.email, "reset", member._id, member.epoch);
      if (localMailEnabled()) await send();
      else if (emailEnabled())
        after(async () => {
          await send();
        });
    }
    return reply({
      notice: localMailEnabled()
        ? "For a registered address, open the private reset link with npm run mail:local -- your-email reset."
        : emailEnabled()
          ? "If the address is registered, check your email."
          : "Email delivery is offline. Contact the store owner to reset your password.",
    });
  }
  if (input.action === "resend") {
    const member = await customer();
    if (!member) return signIn();
    if (member.verified)
      return reply({ notice: "Your email is already verified." });
    if (!(await accountAllowed("resend", member.email))) return slowDown();
    const sent = await issueMail(
      member.email,
      "verify",
      member._id,
      member.epoch,
    );
    return reply({
      notice: !sent
        ? "Email delivery is unavailable. Try again later."
        : localMailEnabled()
          ? "Open the private link with npm run mail:local -- your-email verify."
          : "Check your email for a verification link.",
    });
  }
  if (input.action === "verify") {
    const challenge = await consume(input.token, "verify");
    const saved =
      challenge &&
      (await members().updateOne(
        { _id: challenge.id, epoch: challenge.epoch, disabled: false },
        { $set: { verified: true } },
      ));
    if (!saved?.matchedCount)
      return err("Verification expired. Request another email.");
    return account("Email verified.");
  }
  if (input.action === "login") {
    const loginId = input.identifier || input.email;
    if (!loginId) return err("Enter your email or username.");
    const row = await members().findOne({
      $or: [{ email: loginId }, { username: loginId }],
    });
    if (!(await matches(input.password, row)) || !row || row.disabled)
      return err("Check your sign-in details or account access.", 401);
    await begin(row._id, row.epoch);
    return account();
  }
  if (input.action === "signup") {
    const salt = random(),
      id = new ObjectId();
    await members().insertOne({
      _id: id,
      email: input.email,
      ...(input.username ? { username: input.username } : {}),
      name: input.name,
      verified: false,
      createdAt: new Date(),
      revision: 1,
      disabled: false,
      epoch: 1,
      password: (await derive(input.password, salt)).toString("hex"),
      salt,
    });
    await begin(id, 1);
    // An email delivery problem must not hide a successful signup.
    const sent = await issueMail(input.email, "verify", id, 1).catch(
      () => false,
    );
    return account(
      sent && localMailEnabled()
        ? "Open your private verification link with npm run mail:local -- your-email verify."
        : sent
          ? "Check your email for a verification link."
          : undefined,
    );
  }

  let row;
  if (input.action === "change") {
    const session = await customer();
    if (!session) return signIn();
    if (!(await accountAllowed("change", session.email))) return slowDown();
    row = await members().findOne({
      _id: session._id,
      epoch: session.epoch,
      disabled: false,
    });
    if (!(await matches(input.current, row)))
      return err("Check your current password.", 401);
  } else {
    const challenge = await consume(input.token, "reset");
    if (challenge)
      row = await members().findOne({
        _id: challenge.id,
        epoch: challenge.epoch,
        disabled: false,
      });
  }
  if (!row) return err("Check your password or request a fresh email reset link.", 401);

  const salt = random();
  const changed = await members().updateOne(
    { _id: row._id, epoch: row.epoch, disabled: false },
    {
      $set: {
        salt,
        password: (await derive(input.password, salt)).toString("hex"),
        ...(input.action === "reset" ? { verified: true } : {}),
      },
      $inc: { epoch: 1, revision: 1 },
    },
  );
  if (!changed.matchedCount) return signIn();
  // The epoch change immediately invalidates old sessions and pending links.
  const db = database();
  await db
    .collection("customerSessions")
    .deleteMany({ owner: row._id, epoch: { $lte: row.epoch } });
  await db.collection("emailCodes").deleteMany({
    id: row._id,
    kind: { $in: ["reset", "verify"] },
    epoch: { $lte: row.epoch },
  });
  await begin(row._id, row.epoch + 1);
  return account();
}

export async function POST(req: Request) {
  if (
    preview ||
    !process.env.MONGODB_URI ||
    !process.env.SITE_URL ||
    (!secure &&
      !(
        site.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(site.hostname)
      ))
  )
    return err("Customer sign-in is offline.", 503);
  if (
    req.headers.get("origin") !== site.origin ||
    req.headers.get("host") !== site.host ||
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json" ||
    req.headers.get("x-fts-account") !== "1"
  )
    return err("Request rejected.", 403);
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof PasswordBusy) return slowDown();
    if (e instanceof TooLarge) return err("Request too large.", 413);
    if (e instanceof MongoServerError && e.code === 11000)
      return err("That email or username is already registered.", 409);
    if (e instanceof z.ZodError) {
      const key = e.issues[0]?.path[0];
      if (key === "password" && e.issues[0].message === passwordMessage)
        return err(passwordMessage);
      if (key === "token") return err("Request a fresh email reset link.");
      return err("Check your account details.");
    }
    if (e instanceof SyntaxError) return err("Invalid request.");
    return err("Account service unavailable. Try again later.", 503);
  }
}
