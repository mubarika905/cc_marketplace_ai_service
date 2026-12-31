import { appendFileSync, cpSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
const staging = resolve(".site-build");
rmSync(staging, { force: true, recursive: true });
mkdirSync(staging);
for (const f of [
  "app",
  "lib",
  "data",
  "public",
  "tsconfig.json",
  "next.config.mjs",
  "package.json",
])
  cpSync(f, resolve(staging, f), {
    recursive: true,
    filter: (path) =>
      !path.endsWith("api") &&
      !path.endsWith("track") &&
      !path.endsWith("feed.xml") &&
      !path.endsWith("admin") &&
      !path.endsWith("account") &&
      !path.endsWith("engage.ts") &&
      !path.endsWith("customer.ts") &&
      !path.endsWith("sitemap.ts"),
  });
// Only the offline preview has a fixed list of product pages.
appendFileSync(
  resolve(staging, "app/custom/[slug]/page.tsx"),
  "\nexport async function generateStaticParams(){return (await products()).map(({slug})=>({slug}))}\n",
);
appendFileSync(
  resolve(staging, "app/products/[slug]/page.tsx"),
  `
export async function generateStaticParams() {
  return (await products()).map(({ slug }) => ({ slug }));
}
`,
);
appendFileSync(
  resolve(staging, "app/[collection]/page.tsx"),
  `
export async function generateStaticParams(){const list=await products();return [...Object.keys(pages),...Object.keys(landings).filter(slug=>selectLanding(list,slug).length)].map(collection=>({collection}))}
`,
);
appendFileSync(
  resolve(staging, "app/blog/[slug]/page.tsx"),
  `
export async function generateStaticParams(){return (await published()).filter(e=>e.kind==="blog").map(e=>({slug:e.slug}))}
`,
);
appendFileSync(
  resolve(staging, "app/help/[topic]/page.tsx"),
  "\nexport function generateStaticParams(){return Object.keys(pages).map(topic=>({topic}))}\n",
);
execFileSync(
  process.execPath,
  [resolve("node_modules/next/dist/bin/next"), "build", "--webpack"],
  {
    cwd: staging,
    stdio: "inherit",
    env: {
      ...process.env,
      SITES_PREVIEW: "1",
      SITE_URL: "https://fittracksuite.com",
      ALLOW_INDEXING: "false",
    },
  },
);
rmSync("out", { force: true, recursive: true });
cpSync(resolve(staging, "out"), "out", { recursive: true });
