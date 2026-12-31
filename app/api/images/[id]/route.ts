import { database } from "@/lib/server";
import { localDemo } from "@/lib/admin/auth";
import { ObjectId } from "mongodb";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!localDemo || !ObjectId.isValid(id))
    return new Response(null, { status: 404 });
  const image = await database()
    .collection("adminImages")
    .findOne({ _id: new ObjectId(id) });
  if (!image?.bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes.buffer), {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
