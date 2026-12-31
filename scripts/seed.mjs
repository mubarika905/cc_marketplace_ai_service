import { storeClient } from "../lib/mongo.mjs";
import { v2 as cloud } from "cloudinary";
import sample from "../data/catalog.json" with { type: "json" };
const env = process.env;
for (const k of [
  "MONGODB_URI",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
])
  if (!env[k]) throw Error("Set " + k + " before seeding");
cloud.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});
const client = storeClient(env.MONGODB_URI);
try {
  const db = client.db(env.MONGODB_DB || "fittracksuite");
  const products = db.collection("products");
  await products.createIndex({ slug: 1 }, { unique: true });
  for (const p of sample) {
    if (await products.findOne({ slug: p.slug })) continue;
    const upload = await cloud.uploader.upload("public" + p.image, {
      public_id: "fittracksuite/" + p.slug,
      overwrite: false,
    });
    const image = cloud.url(upload.public_id, {
      secure: true,
      version: upload.version,
      width: 1000,
      crop: "limit",
      quality: "auto",
      fetch_format: "auto",
    });
    await products.updateOne(
      { slug: p.slug },
      {
        $setOnInsert: {
          ...p,
          image,
          active: true,
          approved: false,
          revision: 1,
          stock: Object.fromEntries(p.sizes.map((s) => [s, 0])),
        },
      },
      { upsert: true },
    );
    console.log("Added " + p.slug);
  }
} finally {
  await client.close();
}
