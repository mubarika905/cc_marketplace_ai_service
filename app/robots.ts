import type { MetadataRoute } from "next";
import { url, preview } from "@/lib/server";
export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  if (preview || process.env.ALLOW_INDEXING !== "true")
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/account/", "/track/", "/api/"],
    },
    sitemap: new URL("/sitemap.xml", url).href,
  };
}
