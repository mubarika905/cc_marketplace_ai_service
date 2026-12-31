import { database, live, url } from "./server";
import { randomBytes, createHash } from "node:crypto";
import { ObjectId, type Document } from "mongodb";
import { carrierLink } from "./commerce";
import { localToken } from "./local-token.mjs";
export const emailEnabled = () =>
  !!(
    process.env.RESEND_API_KEY &&
    process.env.EMAIL_FROM &&
    process.env.LOCAL_STORE !== "1"
  );
export const orders = () =>
  database().collection(live ? "orders" : "demoOrders");
export const hashToken = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const newKey = () => randomBytes(32).toString("base64url");
export async function mail(
  to: string,
  subject: string,
  body: string,
  key: string,
  sensitive = false,
) {
  if (!to) return false;
  const queue = database().collection<{
    _id: string;
    to: string;
    subject: string;
    body: string;
    createdAt: Date;
    state: string;
  }>("messages");
  const state = emailEnabled() ? "Queued" : "Preview";
  if (!sensitive)
    await queue.updateOne(
      { _id: key },
      { $setOnInsert: { to, subject, body, createdAt: new Date(), state } },
      { upsert: true },
    );
  if (!emailEnabled()) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject,
        text: body,
      }),
      signal: AbortSignal.timeout(6500),
    });
    if (!r.ok) throw Error();
    if (!sensitive)
      await queue.updateOne({ _id: key }, { $set: { state: "Sent" } });
    return true;
  } catch {
    if (!sensitive)
      await queue.updateOne({ _id: key }, { $set: { state: "Failed" } });
    return false;
  }
}
export const codeOf = (o: Document) =>
  o.code || "#" + o._id.toString().slice(-8).toUpperCase();
export async function notifyOrder(id: ObjectId, event: string) {
  const o = await orders().findOne({ _id: id });
  if (!o?.email) return;
  const code = codeOf(o);
  const links = carrierLink(o.carrier, o.tracking);
  const summary = o.items
    .map(
      (i: Document) =>
        i.name + " / " + i.color + " / " + i.size + " × " + i.qty,
    )
    .join("\n");
  const details = [
    event,
    summary,
    o.giftUsed && "Gift credit applied $" + (o.giftUsed / 100).toFixed(2),
    o.pointsUsed && "Points applied " + o.pointsUsed,
    o.earned && !o.refunded && "Points earned " + o.earned,
    "Total $" + ((o.charged ?? o.total) / 100).toFixed(2),
    o.tracking && "Tracking " + o.tracking,
    links,
    "Order help " + new URL("/track/", url).href,
  ]
    .filter(Boolean)
    .join("\n\n");
  await mail(
    o.email,
    "YourTracksuit " + code + " · " + event,
    details,
    "order-" + id + "-" + hashToken(event).slice(0, 18),
  );
}
export const localMailEnabled = () =>
  process.env.LOCAL_STORE === "1" &&
  new URL(url).hostname === "localhost" &&
  !!process.env.LOCAL_MAIL_SECRET;
export async function issueMail(
  to: string,
  kind: "reset" | "verify" | "track" | "confirm",
  id: ObjectId,
  epoch?: number,
) {
  if (!emailEnabled() && !localMailEnabled()) return false;
  const local = localMailEnabled()
    ? { localTo: to, nonce: newKey() }
    : undefined;
  const token = local
    ? localToken(process.env.LOCAL_MAIL_SECRET!, local.nonce)
    : newKey();
  const hash = hashToken(token);
  const c = database().collection("emailCodes");
  await c.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  await c.createIndex({ hash: 1 }, { unique: true });
  await c.insertOne({
    hash,
    kind,
    id,
    epoch,
    origin: new URL(url).origin,
    expires: new Date(Date.now() + 900000),
    ...local,
  });
  if (local) return true;
  const action =
    kind === "confirm"
      ? "Confirm your subscription to YourTracksuit emails"
      : kind === "verify"
        ? "Verify your email"
        : kind === "track"
          ? "View your order"
          : "Reset your password";
  const path =
    kind === "confirm" ? "/" : kind === "track" ? "/track/" : "/account/";
  return mail(
    to,
    action + " · YourTracksuit",
    action +
      " within 15 minutes.\n\n" +
      new URL(path + "#" + kind + "=" + token, url).href +
      "\n\nIgnore this email if you did not request it.",
    "auth-" + hash,
    true,
  );
}
export async function consume(token: unknown, kind: string) {
  if (typeof token !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(token))
    return null;
  return database()
    .collection("emailCodes")
    .findOneAndDelete({
      hash: hashToken(token),
      kind,
      origin: new URL(url).origin,
      expires: { $gt: new Date() },
    });
}
