import { database, products } from "@/lib/server";
import { allowed } from "@/lib/limits";
import { readJSON } from "@/lib/read-json";
import { designLimit, draftSchema, matchesProduct, type Draft } from "@/lib/hoodie";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!process.env.MONGODB_URI) return Response.json({ error: "Sharing needs the store database." }, { status: 503, headers });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (!(await allowed(request, "preferences"))) return new Response(null, { status: 429 });
  try {
    const draft = draftSchema.parse(await readJSON(request, designLimit + 1024));
    const product = (await products()).find((item) => item.slug === draft.slug);
    if (!product || (draft.category && product.category !== draft.category) ||
      !product.sizes.includes(draft.size) || !matchesProduct(product.slug, draft.design, product.category))
      return new Response(null, { status: 400 });
    const { team: _team, ...sharedDraft } = draft;
    const shared: Draft = { ...sharedDraft, category: product.category };
    const id = crypto.randomUUID().replaceAll("-", "");
    const collection = database().collection<{ _id: string; draft: Draft; expiresAt: Date }>("sharedDesigns");
    await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await collection.insertOne({ _id: id, draft: shared, expiresAt: new Date(Date.now() + 30 * 86400000) });
    return Response.json({ id }, { status: 201, headers });
  } catch {
    return Response.json({ error: "Check the design or use a smaller logo." }, { status: 400, headers });
  }
}

export async function GET(request: Request) {
  if (!process.env.MONGODB_URI) return Response.json({ error: "Sharing needs the store database." }, { status: 503, headers });
  if (!(await allowed(request, "preferences"))) return new Response(null, { status: 429 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 404, headers });
  const row = await database().collection<{ _id: string; draft: Draft; expiresAt: Date }>("sharedDesigns")
    .findOne({ _id: id, expiresAt: { $gt: new Date() } });
  if (!row) return new Response(null, { status: 404, headers });
  return Response.json({ draft: row.draft }, { headers });
}
