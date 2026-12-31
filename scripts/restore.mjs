import { readFileSync } from "node:fs";
import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { BSON } from "mongodb";
import { storeClient } from "../lib/mongo.mjs";
const [file, name] = process.argv.slice(2);
if (!file || !/^fts_restore_[a-z0-9_]+$/.test(name) || !process.env.RESTORE_URI)
  throw Error(
    "Choose a backup file, an empty fts_restore_* target and RESTORE_URI.",
  );
const data = readFileSync(file);
const decipher = createDecipheriv(
  "aes-256-gcm",
  Buffer.from(process.env.BACKUP_KEY, "base64"),
  data.subarray(0, 12),
);
decipher.setAuthTag(data.subarray(-16));
const snapshot = BSON.EJSON.parse(
  gunzipSync(
    Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]),
  ).toString(),
);
const client = storeClient(process.env.RESTORE_URI);
try {
  const db = client.db(name);
  if (await db.listCollections().hasNext())
    throw Error("Target database must be empty.");
  for (const [key, docs] of Object.entries(snapshot))
    if (docs.length) await db.collection(key).insertMany(docs);
  await db.collection("products").createIndex({ slug: 1 }, { unique: true });
  await db.collection("customers").createIndex({ email: 1 }, { unique: true });
  console.log("Recovered to", name, "Review data before switching over.");
} finally {
  await client.close();
}
