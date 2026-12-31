import sharp from "sharp";
export async function artwork(data: string) {
  if (!data) return "";
  if (
    data.length > 3000000 ||
    !/^data:image\/(png|webp|jpeg);base64,/.test(data)
  )
    throw Error();
  const bytes = Buffer.from(data.split(",")[1], "base64");
  const image = sharp(bytes, { limitInputPixels: 16000000, failOn: "error" });
  const meta = await image.metadata();
  if (
    !["jpeg", "webp", "png"].includes(meta.format) ||
    (meta.pages && meta.pages > 1)
  )
    throw Error();
  const output = await image
    .rotate()
    .resize({
      width: 2200,
      height: 2200,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 95 })
    .toBuffer();
  if (output.length > 2100000) throw Error();
  return "data:image/webp;base64," + output.toString("base64");
}
