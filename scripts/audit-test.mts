import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { readJSON } from "../lib/read-json";
import { storeEntries } from "../lib/library";
import { initial, publicConfig } from "../lib/commerce";
import robotsModule from "../app/robots";
const robots =
  typeof robotsModule === "function"
    ? robotsModule
    : (robotsModule as { default: typeof robotsModule }).default;
const sample = () =>
  new Request("https://example.test", { method: "POST", body: '{"ok":true}' });
assert.deepEqual(await readJSON(sample(), 11), { ok: true });
await assert.rejects(readJSON(sample(), 10), RangeError);
const env = process.env.ALLOW_INDEXING;
process.env.ALLOW_INDEXING = "false";
assert.equal((robots().rules as { disallow: string }).disallow, "/");
process.env.ALLOW_INDEXING = "true";
assert.ok(String(robots().sitemap).endsWith("/sitemap.xml"));
if (env === undefined) delete process.env.ALLOW_INDEXING;
else process.env.ALLOW_INDEXING = env;
assert.equal(
  publicConfig({ ...initial, watchTerms: "private" }).watchTerms,
  "",
);
assert.equal(
  storeEntries(
    Array.from({ length: 20 }, () => ({
      kind: "blog",
      slug: "guide",
      title: "Title",
      published: true,
      rank: 1,
      revision: 1,
      body: "body",
      keyword: "private",
      related: "shirts",
      image: "",
    })),
    "shirts",
  ).length,
  3,
);
console.log("Request byte limits, robots modes and client data filters passed");
const pages = readdirSync("out", { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter(
    (p) =>
      p.endsWith("index.html") && !p.startsWith("_") && !p.startsWith("404/"),
  );
assert(pages.length > 70);
const titles = new Map<string, string>(),
  descs = new Map<string, string>(),
  issues: string[] = [];
let schemas = 0;
for (const p of pages) {
  const html = readFileSync("out/" + p, "utf8");
  const path = "/" + p.replace("index.html", "");
  const title = html.match(/<title>(.*?)<\/title>/)?.[1],
    desc = html.match(/name="description" content="([^"]+)"/)?.[1];
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  assert.match(html, /name="robots" content="noindex/, p);
  if (!title || !desc || !canonical) issues.push("Metadata " + path);
  const aliases: Record<string, string> = {
    "/help/shipping/": "/shipping-policy/",
    "/help/returns/": "/returns-exchanges/",
    "/help/privacy/": "/privacy-policy/",
  };
  if (
    canonical &&
    new URL(canonical).href !==
      "https://fittracksuite.com" + (aliases[path] || path)
  )
    issues.push("Canonical " + path);
  if (!aliases[path])
    for (const [index, k, value] of [
      [titles, "title", title],
      [descs, "description", desc],
    ] as const)
      if (value) {
        if (index.has(value))
          issues.push("Repeated " + k + " " + index.get(value) + " " + path);
        index.set(value, path);
      }
  for (const [, block] of html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  )) {
    JSON.parse(block);
    schemas++;
  }
  for (const [, href] of html.matchAll(/<a [^>]*?href="(\/[^"]*)"/g)) {
    const target = new URL(href, "https://fittracksuite.com").pathname;
    if (!existsSync("out" + target))
      issues.push("Link " + path + " → " + target);
  }
}
console.log(
  {
    pages: pages.length,
    schemas,
    uniqueTitles: titles.size,
    uniqueDescriptions: descs.size,
    issues: issues.length,
  },
  issues.slice(0, 18),
);
assert(schemas > 20);
assert.deepEqual(issues, []);
for (const p of ["", "shop/", "blog/", "products/mens-fleece-hoodie/"])
  console.log("/" + p, statSync("out/" + p + "index.html").size);
