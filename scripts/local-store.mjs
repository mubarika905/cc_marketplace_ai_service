import {
  MongoMemoryReplSet,
  MongoMemoryServer,
} from "mongodb-memory-server-core";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { MongoClient } from "mongodb";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import catalog from "../data/catalog.json" with { type: "json" };

const dev = process.argv[2] === "--dev";
const args = process.argv.slice(dev ? 3 : 2);
const inherited = { ...process.env };
if (dev) nextEnv.loadEnvConfig(process.cwd(), true);
const { values } = parseArgs({
  args,
  options: {
    port: { type: "string", short: "p" },
    hostname: { type: "string", short: "H" },
    "test-db": { type: "boolean" },
  },
  strict: false,
  allowPositionals: true,
});
const port = Number(values.port ?? (dev ? inherited.PORT || 3000 : 3200));
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid store port.");
const origin = "http://localhost:" + port;
const local =
  !dev || (!process.env.MONGODB_URI && process.env.SITES_PREVIEW !== "1");
if (local && dev && process.env.CHECKOUT_MODE === "stripe")
  throw Error("Set MONGODB_URI for Stripe or use CHECKOUT_MODE=demo.");
if (
  local &&
  values.hostname &&
  !["localhost", "127.0.0.1"].includes(values.hostname)
)
  throw Error("The local store only accepts loopback connections.");

async function runNext(config) {
  const nextArgs = args.filter((a) => a !== "--test-db");
  if (!values.hostname) nextArgs.push("--hostname", "127.0.0.1");
  if (!values.port) nextArgs.push("--port", String(port));
  const child = spawn(
    process.execPath,
    [
      resolve("node_modules/next/dist/bin/next"),
      dev ? "dev" : "start",
      ...nextArgs,
    ],
    { stdio: "inherit", env: { ...inherited, ...config } },
  );
  const stop = () => child.kill();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  process.exitCode = await new Promise((done, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => done(code ?? 0));
  });
}

if (!local) {
  // Next loads the project's environment itself. Never seed a configured database.
  await runNext(process.env.SITE_URL ? {} : { SITE_URL: origin });
} else {
  await runLocalStore();
}

async function runLocalStore() {
  const dbPath = resolve(values["test-db"] ? ".local/testdb-8" : ".local/db");
  mkdirSync(dbPath, { recursive: true, mode: 0o700 });
  if (!existsSync(".local/password"))
    writeFileSync(".local/password", randomBytes(32).toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
  const password = readFileSync(".local/password", "utf8");
  const keyfileLocation = resolve(".local/keyfile");
  if (!existsSync(keyfileLocation))
    writeFileSync(keyfileLocation, randomBytes(64).toString("base64"), {
      mode: 0o600,
      flag: "wx",
    });
  const auth = {
    enable: true,
    customRootName: "localuser",
    customRootPwd: password,
    keyfileContent: readFileSync(keyfileLocation, "utf8"),
  };
  const instance = {
    dbPath,
    port: 27319,
    ip: "127.0.0.1",
    portGeneration: false,
    storageEngine: "wiredTiger",
    args: ["--noscripting"],
  };
  // An existing database already has a replica configuration and requires authentication at startup.
  const repl = existsSync(resolve(dbPath, "WiredTiger"))
    ? await MongoMemoryServer.create({
        instance: { ...instance, keyfileLocation, replSet: "testset" },
        auth,
      })
    : await MongoMemoryReplSet.create({
        instanceOpts: [instance],
        replSet: {
          count: 1,
          ip: "127.0.0.1",
          storageEngine: "wiredTiger",
          auth,
        },
      });
  try {
    const uri = new URL(repl.getUri());
    uri.username = "localuser";
    uri.password = password;
    uri.searchParams.set("authSource", "admin");
    uri.searchParams.set("replicaSet", "testset");
    // Only the launcher provisions the database. The web app gets a scoped user.
    const dbName = "fts_local";
    const provisioner = new MongoClient(uri.href, {
      serverSelectionTimeoutMS: 10000,
    });
    const login = "fts_store";
    const appPassword = randomBytes(32).toString("hex");
    try {
      const db = provisioner.db(dbName);
      const existing = await db.command({ usersInfo: login });
      await db.command({
        [existing.users.length ? "updateUser" : "createUser"]: login,
        pwd: appPassword,
        roles: [{ role: "readWrite", db: dbName }],
      });
    } finally {
      await provisioner.close();
    }
    uri.username = login;
    uri.password = appPassword;
    uri.searchParams.set("authSource", dbName);
    const config = {
      MONGODB_URI: uri.href,
      MONGODB_DB: dbName,
      SITE_URL: origin,
      LOCAL_MAIL_SECRET: randomBytes(32).toString("hex"),
      CHECKOUT_MODE: "demo",
      ALLOW_INDEXING: "false",
      LOCAL_STORE: "1",
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      ALERT_EMAIL: "",
      CRON_SECRET: "",
      BACKUP_URL: "",
      BACKUP_TOKEN: "",
      BACKUP_KEY: "",
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      SITES_PREVIEW: "0",
    };
    const client = new MongoClient(config.MONGODB_URI);
    try {
      const db = client.db(config.MONGODB_DB);
      await db
        .collection("products")
        .createIndex({ slug: 1 }, { unique: true });
      for (const [i, p] of catalog.entries()) {
        const stock = Object.fromEntries(
          p.sizes.map((s, j) => [
            s,
            ((i * 5 + j * 3) % 18) + (i % 3 === 0 ? 1 : 5),
          ]),
        );
        await db.collection("products").updateOne(
          { slug: p.slug },
          {
            $setOnInsert: {
              ...p,
              stock,
              revision: 1,
              active: true,
              approved: false,
            },
          },
          { upsert: true },
        );
      }
    } finally {
      await client.close();
    }
    writeFileSync(".local/runtime.json", JSON.stringify(config), {
      mode: 0o600,
    });
    console.log("Local customer accounts:", origin + "/account/");
    console.log(
      "Set ADMIN_USERNAME and ADMIN_PASSWORD, then run npm run admin:local in a second terminal.",
    );
    await runNext(config);
  } finally {
    await repl.stop({ doCleanup: false });
  }
}
