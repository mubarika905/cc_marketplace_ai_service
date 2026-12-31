import { type ClientSession, type Document, ObjectId } from "mongodb";
import { database, live, transaction } from "./server";
import { hashToken, orders } from "./notify";
import type { Config } from "./commerce";
import { randomBytes } from "node:crypto";
export class BalanceError extends Error {}
export function giftHash(raw: string) {
  return hashToken(raw.toUpperCase().replace(/[\s-]/g, ""));
}
export async function issueCard(amount: number) {
  const code = randomBytes(16)
    .toString("hex")
    .toUpperCase()
    .match(/.{4}/g)!
    .join("-");
  const cards = database().collection("giftCards");
  await cards.createIndex({ hash: 1 }, { unique: true });
  await cards.insertOne({
    hash: giftHash(code),
    live,
    amount,
    balance: amount,
    active: true,
    last: code.slice(-4),
    createdAt: new Date(),
  });
  return code;
}
export async function prepareCredit(
  cfg: Config,
  owner: ObjectId | undefined,
  input: Record<string, unknown>,
  merchandise: number,
) {
  const raw = typeof input.gift === "string" ? input.gift.trim() : "";
  let giftId: ObjectId | undefined,
    giftUsed = 0,
    pointsUsed = 0;
  const credit = Math.max(0, merchandise - 50);
  if (raw) {
    if (!cfg.giftsOn || raw.length > 64 || !process.env.MONGODB_URI)
      throw new BalanceError("Gift card unavailable.");
    const card = await database()
      .collection("giftCards")
      .findOne({
        live,
        active: true,
        hash: giftHash(raw),
        balance: { $gt: 0 },
      });
    if (!card) throw new BalanceError("Check the gift card code and balance.");
    giftId = card._id;
    giftUsed = Math.min(card.balance, credit);
    if (!giftUsed)
      throw new BalanceError("No eligible merchandise for this gift card.");
  }
  if (input.usePoints === true) {
    if (!owner) throw new BalanceError("Sign in to use your points.");
    const wallet = await database()
      .collection("wallets")
      .findOne({ owner, live });
    pointsUsed = Math.min(wallet?.points || 0, credit - giftUsed);
    if (pointsUsed <= 0)
      throw new BalanceError("No points can be applied to this bag.");
  }
  const earned = owner
    ? Math.floor(((merchandise - giftUsed - pointsUsed) * cfg.pointsRate) / 100)
    : 0;
  return { giftId, giftUsed, pointsUsed, earned };
}
export async function hold(row: Document, session: ClientSession) {
  if (row.giftUsed) {
    const result = await database()
      .collection("giftCards")
      .updateOne(
        {
          _id: row.giftId,
          live,
          active: true,
          balance: { $gte: row.giftUsed },
        },
        { $inc: { balance: -row.giftUsed } },
        { session },
      );
    if (!result.modifiedCount)
      throw new BalanceError("Gift card balance changed. Apply it again.");
  }
  if (row.pointsUsed) {
    const r = await database()
      .collection("wallets")
      .updateOne(
        { owner: row.customerId, live, points: { $gte: row.pointsUsed } },
        { $inc: { points: -row.pointsUsed } },
        { session },
      );
    if (!r.modifiedCount)
      throw new BalanceError("Points changed. Apply them again.");
  }
}
export async function postSale(row: Document, session: ClientSession) {
  if (!row.customerId) return;
  const db = database(),
    key = { owner: row.customerId, live };
  if (row.earned > 0)
    await db
      .collection("wallets")
      .updateOne(
        key,
        { $inc: { points: row.earned } },
        { upsert: true, session },
      );
  await db
    .collection("shoppers")
    .updateOne(
      { ...key, updated: { $lte: row.createdAt } },
      { $unset: { cart: 1, due: 1 } },
      { session },
    );
}
export async function confirmed(_id: ObjectId) {
  await transaction(async (session) => {
    const r = await orders().findOneAndUpdate(
      { _id, status: "paid", rewarded: { $ne: true } },
      { $set: { rewarded: true } },
      { session },
    );
    if (r) await postSale(r, session);
  });
}
export async function reverse(
  row: Document,
  session: ClientSession,
  expired = false,
) {
  const total = row.charged ?? row.total;
  const previous = row.refunded || 0;
  const after = expired ? total : previous + row.refundPending;
  const full = after >= total;
  if (full && row.giftUsed)
    await database()
      .collection("giftCards")
      .updateOne(
        { _id: row.giftId, live },
        { $inc: { balance: row.giftUsed } },
        { session },
      );
  const earned = expired || !row.rewarded ? 0 : row.earned || 0;
  const delta =
    (full ? row.pointsUsed || 0 : 0) -
    (Math.floor((earned * after) / total) -
      Math.floor((earned * previous) / total));
  if (delta && row.customerId)
    await database()
      .collection("wallets")
      .updateOne(
        { owner: row.customerId, live },
        { $inc: { points: delta } },
        { upsert: true, session },
      );
}
export async function ensureWallets() {
  await database()
    .collection("wallets")
    .createIndex({ owner: 1, live: 1 }, { unique: true });
}
