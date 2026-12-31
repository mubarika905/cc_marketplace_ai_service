import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { database, url } from "@/lib/server";
import { derive, matches, random } from "@/lib/customer";

const site = new URL(url);
const origin = site.origin;
const secure = site.protocol === "https:";
export const ready = Boolean(
  process.env.MONGODB_URI &&
    process.env.SITE_URL &&
    (secure || ["localhost", "127.0.0.1"].includes(site.hostname)),
);
export const localDemo =
  process.env.LOCAL_STORE === "1" &&
  !secure &&
  site.hostname === "localhost" &&
  process.env.CHECKOUT_MODE === "demo";
const cookieName = (secure ? "__Host-" : "") + "fts-admin-session";
const sessions = () => database().collection("adminTokens");
const accounts = () => database().collection("adminAccounts");
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const minute = 60000;
export class Problem extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export function deny(): never {
  throw new Problem(401, "Check your email or username and password.");
}
export function invalid(message: string): never {
  throw new Problem(400, message);
}
export function sameSite(r: Request) {
  return (
    r.headers.get("origin") === origin &&
    r.headers.get("host") === site.host &&
    r.headers.get("x-fts-admin") === "1"
  );
}
export async function session() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) deny();
  const row = await sessions().findOneAndUpdate(
    {
      kind: "session",
      origin,
      hash: digest(token),
      idle: { $gt: new Date() },
      expires: { $gt: new Date() },
    },
    { $set: { idle: new Date(Date.now() + 30 * minute) } },
    { returnDocument: "after" },
  );
  if (!row?.owner) deny();
  const account = await accounts().findOne<{ username: string }>(
    { _id: row.owner, disabled: false },
    { projection: { username: 1 } },
  );
  if (!account) deny();
  return { ...row, owner: row.owner as ObjectId, username: account.username };
}
async function signIn(owner: ObjectId) {
  const token = randomBytes(32).toString("base64url");
  const ttl = 8 * 60 * minute;
  await sessions().insertOne({
    hash: digest(token),
    kind: "session",
    origin,
    owner,
    createdAt: new Date(),
    idle: new Date(Date.now() + 30 * minute),
    expires: new Date(Date.now() + ttl),
  });
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: "strict",
    secure,
    path: "/",
    maxAge: ttl / 1000,
  });
  return { ok: true };
}
export async function auth(action: string, input: Record<string, unknown>) {
  if (action !== "login") return null;
  if (
    typeof input.identifier !== "string" ||
    input.identifier.length < 1 ||
    input.identifier.length > 254 ||
    typeof input.password !== "string" ||
    input.password.length < 1
  )
    deny();
  const identifier = input.identifier.trim().toLowerCase();
  const row = await accounts().findOne<{_id:ObjectId;salt:string;password:string}>({
    disabled: { $ne: true },
    $or: [{ username: identifier }, { email: identifier }],
  });
  if (!(await matches(input.password, row))) deny();
  return signIn(row!._id);
}
export async function securedAuth(
  action: string,
  _input: Record<string, unknown>,
  owner: Awaited<ReturnType<typeof session>>,
) {
  if (action !== "signOut") return null;
  await sessions().deleteOne({ _id: owner._id });
  (await cookies()).set(cookieName, "", {
    path: "/",
    secure,
    httpOnly: true,
    sameSite: "strict",
    maxAge: 0,
  });
  return { ok: true };
}
export { random, derive };
