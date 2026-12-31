import { createHash } from "node:crypto";
import { database } from "./server";

// Trust the platform's client address only when running behind Vercel.
// Other hosts share a larger per-store window and should also limit requests at the edge.
export async function allowed(
  req: Request,
  scope:
    | "signin"
    | "checkout"
    | "customer"
    | "service"
    | "reviews"
    | "preferences"
    | "wishlist"
    | "signupEmail" | "metrics" | "quotes" | "chat" | "poll",
) {
  if (!process.env.MONGODB_URI) return true;
  const ip =
    process.env.VERCEL === "1"
      ? req.headers.get("x-vercel-forwarded-for")
      : null;
  const cap = scope==="poll"?(ip?40:3000):scope==="metrics"?(ip?60:3000):ip ? (scope === "signin" ? 15 : 8) : 120;
  return withinLimit([scope, ip || "store"], cap);
}

// A separate window per normalized identity also covers requests from different IPs.
export function accountAllowed(
  action: "login" | "signup" | "change" | "forgot" | "resend",
  email: string,
) {
  const cap = action === "forgot" || action === "resend" ? 3 : 6;
  return withinLimit(["account", action, email], cap);
}

async function withinLimit(parts: string[], cap: number) {
  const now = Date.now();
  const key = createHash("sha256")
    .update(JSON.stringify([...parts, Math.floor(now / 60000)]))
    .digest("hex");
  const row = await database()
    .collection<{ _id: string; count: number; expires: Date }>("requestLimits")
    .findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { expires: new Date(now + 120000) } },
      { upsert: true, returnDocument: "after" },
    );
  return row !== null && row.count <= cap;
}
