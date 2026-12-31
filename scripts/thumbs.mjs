import sharp from "sharp";
import { statSync } from "node:fs";
let before = 0,
  after = 0;
for (let i = 1; i <= 12; i++) {
  const src = "public/item-" + i + ".webp";
  before += statSync(src).size;
  after += (
    await sharp(src)
      .resize(320)
      .webp({ quality: 80 })
      .toFile("public/small-" + i + ".webp")
  ).size;
}
console.log({ before, after });
