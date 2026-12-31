import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { database, url } from "./server";
import type { ObjectId } from "mongodb";
const origin = new URL(url).origin;
export const secure = new URL(url).protocol === "https:";
export const cookieName = (secure ? "__Host-" : "") + "fts-customer";
export const random = () => randomBytes(32).toString("base64url");
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
// Bound memory use during parallel password checks (~128 MiB per scrypt call).
let activeHashes = 0;
export class PasswordBusy extends Error {}
export async function derive(value: string, salt: string) {
  if (activeHashes >= 2) throw new PasswordBusy();
  activeHashes++;
  try {
    return await new Promise<Buffer>((resolve, reject) =>
      scrypt(
        value,
        salt,
        64,
        { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
        (err, result) => (err ? reject(err) : resolve(result)),
      ),
    );
  } finally {
    activeHashes--;
  }
}
export async function matches(
  value: string,
  row: { salt: string; password: string } | null,
) {
  const key = await derive(value, row?.salt || random());
  const saved = Buffer.from(row?.password || "", "hex");
  return saved.length === key.length && timingSafeEqual(key, saved);
}
export const members = () =>
  database().collection<{
    _id: ObjectId;
    name: string;
    email: string;
    username?: string;
    verified?: boolean;
    disabled: boolean;
    revision: number;
    epoch: number;
    createdAt: Date;
    salt: string;
    password: string;
    recovery?: string;
  }>("customers");
const sessionToken = /^[a-zA-Z0-9_-]{43}$/;
const sessionOptions = {
  path: "/",
  httpOnly: true,
  secure,
  sameSite: "lax",
} as const;
export async function customer() {
  if (!process.env.MONGODB_URI) return null;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !sessionToken.test(token)) return null;
  const session = await database()
    .collection("customerSessions")
    .findOne({
      hash: digest(token),
      origin,
      expires: { $gt: new Date() },
    });
  if (!session) return null;
  return members().findOne(
    { _id: session.owner, epoch: session.epoch, disabled: false },
    {
      projection: {
        _id: 1,
        name: 1,
        email: 1,
        username: 1,
        verified: 1,
        epoch: 1,
      },
    },
  );
}
async function revokeCurrent() {
  const jar = await cookies(),
    token = jar.get(cookieName)?.value;
  if (token && sessionToken.test(token))
    await database()
      .collection("customerSessions")
      .deleteOne({ hash: digest(token), origin });
  return jar;
}
export async function end() {
  const jar = await revokeCurrent();
  jar.set(cookieName, "", { ...sessionOptions, maxAge: 0 });
}
export async function begin(owner: ObjectId, epoch: number) {
  const jar = await revokeCurrent();
  const ttl = 86400,
    token = random();
  await database()
    .collection("customerSessions")
    .insertOne({
      hash: digest(token),
      origin,
      owner,
      epoch,
      expires: new Date(Date.now() + ttl * 1000),
    });
  jar.set(cookieName, token, { ...sessionOptions, maxAge: ttl });
}
