import sharp from "sharp";
const output = await sharp("public/campaign.webp")
  .resize({ width: 1280, withoutEnlargement: true })
  .webp({ quality: 84 })
  .toFile("public/campaign-1280.webp");
console.log("Optimized hero bytes", output.size);
