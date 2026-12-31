import { randomBytes, scrypt } from "node:crypto";
import { readFileSync } from "node:fs";
import { storeClient } from "../lib/mongo.mjs";

const local = process.argv.includes("--local");
const runtime = local ? JSON.parse(readFileSync(".local/runtime.json", "utf8")) : process.env;
const {
  MONGODB_URI,
  MONGODB_DB,
  SITE_URL,
  ADMIN_USERNAME,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
} = { ...runtime, ...process.env };
if (!MONGODB_URI || !SITE_URL || !ADMIN_USERNAME || !ADMIN_PASSWORD)
  throw Error("Set MONGODB_URI, SITE_URL, ADMIN_USERNAME and ADMIN_PASSWORD.");
if (!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(ADMIN_USERNAME))
  throw Error("ADMIN_USERNAME must be 3 to 32 letters, numbers, dots, underscores or hyphens.");
if (ADMIN_PASSWORD.length < 10 || ADMIN_PASSWORD.length > 128)
  throw Error("ADMIN_PASSWORD must contain 10 to 128 characters.");
if (ADMIN_EMAIL && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL))
  throw Error("ADMIN_EMAIL must be a valid email address.");
const origin = new URL(SITE_URL).origin;
const client = storeClient(MONGODB_URI);
const derive = (password, salt) =>
  new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key.toString("hex")),
    ),
  );
try {
  const db = client.db(MONGODB_DB || "fittracksuite");
  const users = db.collection("adminAccounts");
  await users.createIndex({ username: 1 }, { unique: true });
  await users.createIndex(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: "string" } } },
  );
  const username = ADMIN_USERNAME.trim().toLowerCase();
  const email = ADMIN_EMAIL?.trim().toLowerCase() || undefined;
  const salt = randomBytes(32).toString("base64url");
  const password = await derive(ADMIN_PASSWORD, salt);
  await users.updateOne(
    { username },
    {
      $set: {
        username,
        ...(email ? { email } : {}),
        salt,
        password,
        disabled: false,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  );
  // Remove the old code and passkey records so only password sessions remain usable.
  await db.collection("adminTokens").deleteMany({ origin });
  await db.collection("adminKeys").deleteMany({ origin });
  console.log(`Admin account ${username} is ready for ${origin}/admin/.`);
} finally {
  await client.close();
}
