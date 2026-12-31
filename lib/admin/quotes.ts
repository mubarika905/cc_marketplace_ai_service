import { database, live } from "../server";
import { invalid } from "./auth";
import { validQuote, nextSteps } from "../trade";
import { z } from "zod";
export async function quotes(x: Record<string, unknown>) {
  const c = database().collection("quotes");
  if (!x.id) {
    const { page, q, status } = z
      .object({
        page: z.number().int().min(0),
        q: z.string().max(100),
        status: z.string().max(80),
      })
      .parse(x);
    const re = new RegExp(q.replace(/[^a-z0-9@ -]/gi, "."), "i");
    return c
      .find(
        {
          live,
          ...(status ? { status } : {}),
          $or: ["id", "email", "company", "name", "kind", "items.slug"].map(
            (k) => ({ [k]: re }),
          ),
        },
        { projection: { key: 0, _id: 0, art: 0, proof: 0 } },
      )
      .sort({ updated: -1 })
      .skip(page * 10)
      .limit(11)
      .toArray();
  }
  const id = z.string().parse(x.id),
    row = await c.findOne({ live, id });
  if (!row) invalid("Missing quote");
  if (x.op === "proof") {
    if (!["Payment recorded", "Proof ready"].includes(row.status))
      invalid("Record payment before uploading proof.");
    const { artwork } = await import("../artwork");
    const proof = await artwork(z.string().min(30).parse(x.proof)).catch(() =>
      invalid("Choose a valid PNG, JPEG or WebP under 2 MB."),
    );
    const result = await c.updateOne(
      { _id: row._id, revision: z.number().int().parse(x.revision) },
      {
        $set: {
          proof,
          status: "Proof ready",
          updated: new Date(),
          history: [
            ...row.history,
            new Date().toISOString() + " · Proof uploaded",
          ],
        },
        $inc: { revision: 1 },
      },
    );
    if (!result.modifiedCount) invalid("Refresh before uploading.");
    return { ok: true };
  }
  if (x.op === "art") return { art: row.art };
  const input = z
    .object({
      revision: z.number().int(),
      status: z.string(),
      reply: z.string().max(2000),
      internal: z.string().max(2000),
      tracking: z.string().max(180),
      total: z.number().finite().min(0).max(999999),
      expires: z.string().regex(/^$|^\d{4}-\d\d-\d\d$/),
    })
    .parse(x);
  const { revision, status, reply, internal, tracking, total, expires } = input;
  if (status !== row.status && !nextSteps[row.status]?.includes(status))
    invalid("Invalid transition");
  if (status === "Quoted" && !validQuote(total, expires))
    invalid("Set a price and valid expiration date");
  if (
    !["Requested", "Review", "Quoted"].includes(row.status) &&
    (total !== row.total || expires !== row.expires)
  )
    invalid("Reopen for review before changing approved terms");
  if (status === "Proof ready" && row.kind === "Custom" && !row.proof)
    invalid("Upload the artwork proof to share it.");
  if (status === "Shipped" && !tracking) invalid("Enter tracking first");
  const now = new Date();
  const result = await c.updateOne(
    { _id: row._id, revision },
    {
      $set: {
        status,
        reply,
        internal,
        tracking,
        total,
        expires,
        updated: now,
        history: [
          ...row.history,
          now.toISOString() + " · " + status + " · $" + total.toFixed(2),
        ],
      },
      $inc: { revision: 1 },
    },
  );
  if (!result.modifiedCount) invalid("Refresh the quote and try again.");
  return { ok: true };
}
