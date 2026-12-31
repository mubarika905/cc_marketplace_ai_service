import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { MongoClient } from "mongodb";
import { localToken } from "../lib/local-token.mjs";

const env = JSON.parse(readFileSync(".local/runtime.json", "utf8"));
const address = process.argv[2]?.trim().toLowerCase();
const kind = process.argv[3];
if (
  !address ||
  (kind && !["verify", "reset", "track", "confirm"].includes(kind))
)
  throw Error(
    "Usage: npm run mail:local -- email@example.com [verify|reset|track|confirm]",
  );
if (
  env.LOCAL_STORE !== "1" ||
  !env.LOCAL_MAIL_SECRET ||
  env.MONGODB_DB !== "fts_local" ||
  new URL(env.MONGODB_URI).hostname !== "127.0.0.1" ||
  new URL(env.SITE_URL).hostname !== "localhost"
)
  throw Error("Start the local store first.");
const client = new MongoClient(env.MONGODB_URI, {
  serverSelectionTimeoutMS: 3000,
});
try {
  const row = await client
    .db(env.MONGODB_DB)
    .collection("emailCodes")
    .findOne(
      {
        localTo: address,
        origin: env.SITE_URL,
        ...(kind ? { kind } : {}),
        expires: { $gt: new Date() },
      },
      { sort: { _id: -1 } },
    );
  const token = row && localToken(env.LOCAL_MAIL_SECRET, row.nonce);
  if (!row || createHash("sha256").update(token).digest("hex") !== row.hash)
    throw Error(
      "No pending link for this address. Request a new one in the store.",
    );
  const path =
    row.kind === "confirm"
      ? "/"
      : row.kind === "track"
        ? "/track/"
        : "/account/";
  console.log("Private local link. Keep it out of chat and screenshots.");
  console.log(new URL(path + "#" + row.kind + "=" + token, env.SITE_URL).href);
} finally {
  await client.close();
}
