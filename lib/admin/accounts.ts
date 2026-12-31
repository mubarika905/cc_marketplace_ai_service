import { MongoServerError, ObjectId } from "mongodb";
import { z } from "zod";
import { database, transaction } from "../server";
import { derive, matches, members, random } from "../customer";
import { newPassword } from "../password.mjs";
import { Problem, invalid } from "./auth";

const profile = {
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,31}$/),
  email: z.string().trim().toLowerCase().max(254).email().or(z.literal("")).optional(),
};
const management = {
  id: z.string().regex(/^[a-f0-9]{24}$/),
  expectedUsername: profile.username,
  current: z.string().min(1),
};
const credentials = {
  current: z.string().min(1),
  password: newPassword,
};
const request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("adminEdit"), ...management, ...profile }),
  z.object({ action: z.literal("adminSuspend"), ...management }),
  z.object({ action: z.literal("adminReactivate"), ...management }),
  z.object({ action: z.literal("adminDelete"), ...management, confirm: z.string() }),
  z.object({
    action: z.literal("adminCreate"),
    ...profile,
    ...credentials,
  }),
  z.object({
    action: z.literal("adminPassword"),
    id: z.string().regex(/^[a-f0-9]{24}$/),
    ...credentials,
  }),
  z.object({
    action: z.literal("customerPassword"),
    id: z.string().regex(/^[a-f0-9]{24}$/),
    revision: z.number().int().positive(),
    ...credentials,
  }),
]);

export async function listAdmins(actor: ObjectId) {
  const rows = await database().collection("adminAccounts")
    .find({}, { projection: { username: 1, email: 1, disabled: 1 } })
    .sort({ username: 1 }).toArray();
  return rows.map(row => ({
    id: row._id.toHexString(),
    username: row.username,
    email: row.email,
    disabled: !!row.disabled,
    self: row._id.equals(actor),
  }));
}

export async function manageAccount(input: unknown, actor: ObjectId) {
  const result = request.safeParse(input);
  if (!result.success) {
    const key = result.error.issues[0].path[0];
    if (key === "password") throw result.error;
    if (key === "username") invalid("Use 3 to 32 letters, numbers, dots, underscores or hyphens. Start with a letter or number.");
    if (key === "email") invalid("Enter a valid email address.");
    invalid("Check your account details and current password.");
  }
  const data = result.data;
  const db = database();
  const accounts = db.collection("adminAccounts");
  const owner = await accounts.findOne<{ salt: string; password: string }>({
    _id: actor, disabled: false,
  });
  if (!owner || !(await matches(data.current, owner)))
    throw new Problem(403, "Check your current password.");

  const id = data.action === "adminCreate" ? new ObjectId() : new ObjectId(data.id);
  if ("expectedUsername" in data && data.action !== "adminEdit" && id.equals(actor))
    throw new Problem(403, "You cannot manage your own account here.");
  if (data.action === "adminDelete" && data.confirm !== data.expectedUsername)
    invalid("Type the admin username to confirm deletion.");

  const salt = random();
  const password = "password" in data ? (await derive(data.password, salt)).toString("hex") : undefined;
  const updatedAt = new Date();
  try {
    await transaction(async session => {
      // Serialize changes involving the acting admin so two admins cannot disable each other concurrently.
      const active = await accounts.updateOne(
        { _id: actor, disabled: false, salt: owner.salt },
        { $inc: { managementRevision: 1 } },
        { session },
      );
      if (!active.matchedCount)
        throw new Problem(403, "Your credentials changed. Sign in again.");
      if ("expectedUsername" in data) {
        const target = { _id: id, username: data.expectedUsername };
        let changed;
        if (data.action === "adminDelete") {
          changed = (await accounts.deleteOne(target, { session })).deletedCount;
        } else if (data.action === "adminEdit") {
          changed = (await accounts.updateOne(target, {
            $set: { username: data.username, updatedAt, ...(data.email ? { email: data.email } : {}) },
            ...(!data.email ? { $unset: { email: "" } } : {}),
          }, { session })).matchedCount;
        } else {
          const disabled = data.action === "adminSuspend";
          changed = (await accounts.updateOne(
            { ...target, disabled: !disabled },
            { $set: { disabled, updatedAt } },
            { session },
          )).matchedCount;
        }
        if (!changed) throw new Problem(409, "Admin account changed. Refresh and try again.");
        await db.collection("adminTokens").deleteMany({ owner: id }, { session });
      } else if (data.action === "adminCreate") {
        // The bootstrap CLI creates unique indexes on username and optional email.
        await accounts.insertOne({
          _id: id, username: data.username, ...(data.email ? { email: data.email } : {}),
          disabled: false, createdAt: updatedAt, updatedAt, salt, password,
        }, { session });
      } else if (data.action === "customerPassword") {
        const change = await members().updateOne(
          { _id: id, revision: data.revision },
          { $set: { salt, password }, $inc: { epoch: 1, revision: 1 } },
          { session },
        );
        if (!change.matchedCount)
          throw new Problem(409, "Customer details changed. Refresh and try again.");
        await db.collection("customerSessions").deleteMany({ owner: id }, { session });
        await db.collection("emailCodes").deleteMany(
          { id, kind: { $in: ["reset", "verify"] } },
          { session },
        );
      } else {
        const change = await accounts.updateOne(
          { _id: id, disabled: false },
          { $set: { salt, password, updatedAt } },
          { session },
        );
        if (!change.matchedCount) throw new Problem(404, "Admin account unavailable.");
        await db.collection("adminTokens").deleteMany({ owner: id, kind: "session" }, { session });
      }
      await db.collection("adminLog").insertOne({
        action: data.action, actor, id, time: updatedAt,
      }, { session });
    });
  } catch (error) {
    if ((data.action === "adminCreate" || data.action === "adminEdit") && error instanceof MongoServerError && error.code === 11000)
      throw new Problem(409, "An admin already uses that username or email.");
    throw error;
  }
  return { id: id.toHexString(), self: (data.action === "adminPassword" || data.action === "adminEdit") && id.equals(actor) };
}
