import { readJSON } from "@/lib/read-json";
import { allowed } from "@/lib/limits";
import { database, products, url, live } from "@/lib/server";
import { settings } from "@/lib/config";
import { validQuote, eligible } from "@/lib/trade";
import { artwork } from "@/lib/artwork";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
const line = z.object({
  slug: z.string().max(100),
  quantity: z.number().int().min(1).max(100000),
  color: z.string().trim().min(1).max(150),
  sizes: z.string().trim().min(1).max(300),
});
const short = z.string().trim().max(200);
const schema = z.object({
  name: short.min(2),
  phone: short,
  email: short.email(),
  company: short,
  address: z.string().trim().min(3).max(500),
  deadline: short,
  notes: z.string().max(2500),
  items: z.array(line).min(1).max(20),
  method: short,
  design: z.string().max(5000).default(""),
  art: z.string().default(""),
});
function send(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== new URL(url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return send({}, 403);
  if (
    !Number(req.headers.get("content-length")) ||
    Number(req.headers.get("content-length")) > 3200000
  )
    return send({ error: "Choose a smaller file." }, 413);
  if (!process.env.MONGODB_URI || !(await allowed(req, "quotes")))
    return send({ error: "Please try later." }, 429);
  try {
    const data = z
        .record(z.string(), z.unknown())
        .parse(await readJSON(req, 3200000)),
      coll = database().collection("quotes"),
      now = new Date(),
      time = now.toISOString();
    if (data.token) {
      const key = createHash("sha256")
        .update(z.string().length(48).parse(data.token))
        .digest("hex");
      const row = await coll.findOne(
        { key, live },
        { projection: { key: 0, internal: 0, _id: 0, art: 0 } },
      );
      if (!row) return send({ error: "Invalid private link." }, 404);
      if (data.op === "read") return send(row);
      const status =
        data.op === "approve" &&
        row.status === "Quoted" &&
        validQuote(row.total, row.expires)
          ? "Approved"
          : data.op === "proof" && row.status === "Proof ready"
            ? "Artwork approved"
            : data.op === "revise" &&
                ["Quoted", "Proof ready"].includes(row.status)
              ? row.status === "Quoted"
                ? "Review"
                : "Payment recorded"
              : "";
      if (!status || data.revision !== row.revision)
        return send(
          { error: "Refresh the request or ask for an updated quote." },
          409,
        );
      const result = await coll.updateOne(
        { key, live, revision: row.revision },
        {
          $set: {
            status,
            updated: now,
            history: [
              ...row.history,
              time + " · " + status + " " + short.parse(data.message || ""),
            ],
          },
          $inc: { revision: 1 },
        },
      );
      return result.modifiedCount
        ? send({ ok: true })
        : send({ error: "Refresh request" }, 409);
    }
    const form = schema.parse(data),
      cfg = await settings(),
      catalog = await products();
    if (
      !cfg.bulkOn ||
      form.items.some(
        (i) =>
          !catalog.some(
            (p) => p.slug === i.slug && eligible(i.slug, cfg.bulkStyles),
          ),
      ) ||
      form.items.reduce((n, x) => n + x.quantity, 0) <
        Math.max(1, cfg.bulkMin) ||
      !cfg.methods
        .split(",")
        .map((m) => m.trim())
        .includes(form.method)
    )
      return send(
        {
          error:
            "Check eligible products, total quantity and decoration method.",
        },
        400,
      );
    const token = randomBytes(24).toString("hex"),
      id = "FTS-" + randomBytes(6).toString("hex").toUpperCase();
    await coll.insertOne({
      ...form,
      art: await artwork(form.art),
      id,
      live,
      key: createHash("sha256").update(token).digest("hex"),
      kind: form.design ? "Custom" : "Wholesale",
      status: "Requested",
      created: now,
      updated: now,
      history: [time + " · Requested"],
      revision: 1,
      total: 0,
      reply: "",
      expires: "",
    });
    return send({ id, token });
  } catch {
    return send(
      { error: "Check the request and use a PNG, JPEG or WebP under 2 MB." },
      400,
    );
  }
}
