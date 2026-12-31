import { reviews } from "@/lib/reviews";

import { session } from "@/lib/admin/auth";
import { settings } from "@/lib/config";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  if (!process.env.MONGODB_URI || !/^[a-f0-9-]{36}$/.test(id)) return missing();
  const cfg = await settings();
  const row = await reviews().findOne(
    { photo: id },
    { projection: { status: 1, bytes: 1 } },
  );
  if (!row?.bytes) return missing();
  if (!cfg.reviewsOn || row.status !== "published") {
    try {
      await session();
    } catch {
      return missing();
    }
  }
  return new Response(new Uint8Array(row.bytes.value()), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
