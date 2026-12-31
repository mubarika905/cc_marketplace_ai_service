import { createCipheriv, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { BSON } from "mongodb";
import { database, transaction } from "./server";
export const collections = [
  "settings",
  "products",
  "orders",
  "customers",
  "support",
  "content",
  "adminImages",
  "adminLog",
  "productReviews",
  "shoppers",
  "subscribers",
  "restock",
  "giftCards",
  "wallets",
];
export async function backup() {
  const key = Buffer.from(process.env.BACKUP_KEY || "", "base64");
  const endpoint = new URL(process.env.BACKUP_URL || "");
  if (
    endpoint.protocol !== "https:" ||
    key.length !== 32 ||
    !process.env.BACKUP_TOKEN
  )
    throw Error("Storage configuration incomplete");
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const snapshot = await transaction(async (session) => {
    const data: Record<string, unknown[]> = {};
    let bytes = 0;
    for (const name of collections) {
      data[name] = [];
      const cursor = database()
        .collection(name)
        .find(
          {},
          {
            session,
            projection: name === "productReviews" ? {} : { bytes: 0 },
          },
        );
      for await (const doc of cursor) {
        bytes += BSON.calculateObjectSize(doc);
        if (bytes > 32 * 1024 * 1024)
          throw Error("Enable managed snapshots for larger stores.");
        data[name].push(doc);
      }
    }
    return gzipSync(BSON.EJSON.stringify(data, { relaxed: false }));
  });
  const payload = Buffer.concat([
    iv,
    cipher.update(snapshot),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  endpoint.pathname =
    endpoint.pathname.replace(/\/$/, "") +
    "/fts-" +
    new Date().toISOString().replaceAll(":", "-") +
    ".bin";
  const r = await fetch(endpoint, {
    method: "PUT",
    body: new Uint8Array(payload),
    redirect: "error",
    headers: {
      Authorization: "Bearer " + process.env.BACKUP_TOKEN,
      "Content-Type": "application/octet-stream",
    },
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) throw Error("Backup failed");
  return endpoint.pathname.split("/").pop();
}
