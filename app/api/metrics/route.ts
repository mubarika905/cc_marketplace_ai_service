import { readJSON } from "@/lib/read-json";
import { settings } from "@/lib/config";
import { database, url } from "@/lib/server";
import { allowed } from "@/lib/limits";
import { z } from "zod";
const sample = z
  .object({
    name: z.enum([
      "view_item",
      "add_to_cart",
      "view_cart",
      "begin_checkout",
      "purchase",
      "CLS",
      "INP",
      "LCP",
    ]),
    value: z.number().finite().min(0).max(120000),
  })
  .strict();
export async function POST(req: Request) {
  if (
    !process.env.MONGODB_URI ||
    req.headers.get("origin") !== new URL(url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  if (
    !Number(req.headers.get("content-length")) ||
    Number(req.headers.get("content-length")) > 150
  )
    return new Response(null, { status: 413 });
  if (!(await allowed(req, "metrics")))
    return new Response(null, { status: 429 });
  if (!(await settings()).vitalsOn) return new Response(null, { status: 404 });
  const data = sample.safeParse(await readJSON(req, 150).catch(() => null));
  if (!data.success) return new Response(null, { status: 400 });
  const { name, value } = data.data;
  const bucket =
    name === "CLS"
      ? Math.min(500, Math.round(value * 1000))
      : name === "INP" || name === "LCP"
        ? Math.min(30000, Math.round(value / 10) * 10)
        : 1;
  const day = new Date().toISOString().slice(0, 10);
  await database()
    .collection<{
      _id: string;
      day: string;
      name: string;
      bucket: number;
      count: number;
    }>("siteMetrics")
    .updateOne(
      { _id: day + "-" + name + "-" + bucket },
      { $inc: { count: 1 }, $setOnInsert: { day, name, bucket } },
      { upsert: true },
    );
  return new Response(null, { status: 204 });
}
