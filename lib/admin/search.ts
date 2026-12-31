import { database, products, url, live } from "../server";
import { settings, redirects } from "../config";
import { visibleContent } from "../library";
import { colors, selectLanding, landings } from "../commerce";
import { departments } from "../trade";
import research from "./research.json";
const day = (ago = 0) =>
  new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
const normalize = (q: string) =>
  q.toLowerCase().replace(/['’]/g, "").trim().replace(/\s+/g, " ");
type Rank = {
  keyword: string;
  position: number;
  clicks: number;
  impressions: number;
};
type Snapshot = { _id: string; rows: Rank[] };
type Check = { _id: string; status: number; date: string };
const configured = () =>
  Boolean(
    process.env.GSC_PROPERTY &&
    process.env.GSC_CLIENT_ID &&
    process.env.GSC_CLIENT_SECRET &&
    process.env.GSC_REFRESH_TOKEN,
  );
export async function readRanks(keys: Set<string>) {
  const env = process.env;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.GSC_CLIENT_ID!,
      client_secret: env.GSC_CLIENT_SECRET!,
      refresh_token: env.GSC_REFRESH_TOKEN!,
    }),
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok) throw Error();
  const { access_token } = await response.json();
  if (!access_token) throw Error();
  const r = await fetch(
    "https://www.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(env.GSC_PROPERTY!) +
      "/searchAnalytics/query",
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8500),
      headers: {
        Authorization: "Bearer " + access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        startDate: day(30),
        endDate: day(3),
        dimensions: ["query"],
        dimensionFilterGroups: [
          { filters: [{ dimension: "country", expression: "usa" }] },
        ],
        rowLimit: 25000,
      }),
    },
  );
  if (!r.ok) throw Error();
  const rows: Rank[] = [];
  for (const {
    keys: [q],
    position,
    clicks,
    impressions,
  } of (await r.json()).rows || []) {
    const keyword = normalize(q);
    if (!keys.has(keyword) || !Number.isFinite(position) || !(impressions > 0))
      continue;
    const existing = rows.find((x) => x.keyword === keyword);
    if (existing) {
      existing.position =
        (existing.position * existing.impressions + position * impressions) /
        (existing.impressions + impressions);
      existing.impressions += impressions;
      existing.clicks += clicks;
    } else rows.push({ keyword, position, clicks, impressions });
  }
  return rows.map((r) => ({
    ...r,
    position: Math.round(r.position * 10) / 10,
  }));
}
async function targets() {
  const entries = await visibleContent(),
    catalog = await products(),
    config = await settings();
  const pages = new Map<string, string[]>(),
    paths = new Set([
      "/",
      "/blog/",
      "/faq/",
      "/shop/",
      "/men/",
      "/women/",
      "/help/contact/",
    ]);
  for (const path of [
    "/about/",
    "/shipping-policy/",
    "/privacy-policy/",
    "/returns-exchanges/",
    "/size-guide/",
    "/bulk-order/",
    "/wholesale/",
    "/help/terms/",
  ])
    paths.add(path);
  if (config.shoppingOn) paths.add("/feed.xml/");
  if (catalog.length) paths.add("/custom/");
  if (catalog.some(p=>p.category==="sweatpants")) paths.add("/custom/fleece-pants/");
  if (catalog.some(p=>p.category==="shorts")) paths.add("/custom/fleece-shorts/");
  if (catalog.some(p=>p.category==="shirts")) paths.add("/custom/fleece-shirts/");
  if (catalog.some(p=>p.category==="tracksuits" || p.category==="sets")) paths.add("/custom/fleece-tracksuits/");
  const issues: string[] = [];
  const add = (q: string, path: string) => {
    paths.add(path);
    const k = normalize(q);
    if (k) pages.set(k, [...(pages.get(k) || []), path]);
  };
  const titles = new Map<string, string[]>(),
    descriptions = new Map<string, string[]>();
  const review = (path: string, title: string, desc: string) => {
    for (const [index, value] of [
      [titles, title],
      [descriptions, desc.slice(0, 160)],
    ] as const) {
      const key = normalize(value);
      if (key) index.set(key, [...(index.get(key) || []), path]);
    }
  };
  for (const [slug, title] of Object.entries(departments))
    add(title, "/wholesale/" + slug + "/");
  for (const p of catalog) {
    review(
      "/products/" + p.slug + "/",
      p.metaTitle || p.name,
      p.metaDescription || p.description,
    );
    add(p.name, "/products/" + p.slug + "/");
    paths.add("/custom/" + p.slug + "/");
    for (const t of colors(p))
      for (const image of t.gallery)
        if (image.startsWith("/")) paths.add(image);
  }
  for (const e of entries) {
    if (e.kind === "faq") continue;
    const path = (e.kind === "blog" ? "/blog/" : "/") + e.slug + "/";
    if (
      e.kind === "landing" &&
      (!Object.hasOwn(landings, e.slug) ||
        !selectLanding(catalog, e.slug).length)
    ) {
      issues.push(path + " has no matching products and is hidden");
      continue;
    }
    if (e.kind === "category" && !catalog.some((p) => p.category === e.slug)) {
      issues.push(path + " is empty");
      continue;
    }
    if (e.image.startsWith("/")) paths.add(e.image);
    add(e.keyword, path);
    review(path, e.title, e.body);
  }
  for (const [from, to] of Object.entries(redirects(config.redirects)))
    if (!paths.has("/" + to + "/"))
      issues.push("/" + from + "/ points to unavailable /" + to + "/");
  const keys = new Set([
    ...research.map((r) => r.keyword),
    ...pages.keys(),
    ...config.watchTerms.split("\n").map(normalize).filter(Boolean),
  ]);
  return {
    conflicts: [
      ...([
        [titles, "Title"],
        [descriptions, "Description"],
        [pages, "Keyword"],
      ] as const),
    ].flatMap(([index, label]) =>
      Array.from(index.entries())
        .filter(([, paths]) => paths.length > 1)
        .map(([value, paths]) => ({ value, label, paths })),
    ),
    config,
    keys,
    issues,
    paths: [...paths].filter(
      (p) =>
        /^\/[a-zA-Z0-9_./-]*$/.test(p) &&
        !p.includes("..") &&
        !p.includes("//"),
    ),
    pages,
    catalog,
  };
}
const checks = () => database().collection<Check>("searchChecks");
async function crawl(paths: string[]) {
  const previous = await checks().find().toArray();
  const data = new Map(previous.map((x) => [x._id, x.date]));
  const queue = paths
    .sort((a, b) => (data.get(a) || "").localeCompare(data.get(b) || ""))
    .slice(0, 20);
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (queue.length) {
        const path = queue.shift()!;
        let status = 0;
        try {
          const res = await fetch(new URL(path, url), {
            method: "HEAD",
            redirect: "manual",
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          });
          status = res.status;
        } catch {}
        await checks().updateOne(
          { _id: path },
          { $set: { status, date: new Date().toISOString() } },
          { upsert: true },
        );
      }
    }),
  );
}
export async function monitorSearch() {
  const { keys, config, paths } = await targets();
  const db = database();
  await db.collection("siteMetrics").deleteMany({ day: { $lt: day(29) } });
  await db
    .collection<Snapshot>("searchRanks")
    .deleteMany({ _id: { $lt: day(395) } });
  await checks().deleteMany({ _id: { $nin: paths } });
  if (config.monitorOn) await crawl(paths);
  if (config.rankOn && configured()) {
    let ok = true;
    try {
      const rows = await readRanks(keys);
      await db
        .collection<Snapshot>("searchRanks")
        .replaceOne({ _id: day(3) }, { rows }, { upsert: true });
    } catch {
      ok = false;
    }
    await db
      .collection<{ _id: string; ok: boolean; day: string }>("searchStatus")
      .updateOne(
        { _id: "sync" },
        { $set: { ok, day: day() } },
        { upsert: true },
      );
  }
}

export async function searchReport(refresh: boolean) {
  if (refresh) await monitorSearch();
  const { keys, config, paths, issues, pages, catalog, conflicts } =
    await targets();
  const db = database(),
    snapshots = await db
      .collection<Snapshot>("searchRanks")
      .find()
      .sort({ _id: -1 })
      .limit(2)
      .toArray();
  const syncState = await db
    .collection("searchStatus")
    .findOne({ _id: { $exists: true } });
  const tested = await checks()
    .find({ _id: { $in: paths } })
    .sort({ date: -1 })
    .toArray();
  for (const c of tested)
    if (c.status < 200 || c.status >= 400)
      issues.push(
        c._id +
          " · " +
          (c.status || "No response") +
          " · " +
          c.date.slice(0, 10),
      );
  const rows = Array.from(keys, (keyword) => {
    const info = research.find((x) => x.keyword === keyword),
      current = snapshots[0]?.rows.find((x) => x.keyword === keyword);
    return {
      keyword,
      volume: info?.volume,
      kd: info?.kd,
      domains: info?.domains,
      paths: pages.get(keyword) || [],
      current,
      previous: snapshots[1]?.rows.find((x) => x.keyword === keyword)?.position,
    };
  }).sort(
    (a, b) =>
      (a.kd ?? 101) - (b.kd ?? 101) || (b.volume || 0) - (a.volume || 0),
  );
  const buckets = await db
    .collection("siteMetrics")
    .aggregate<{ _id: { name: string; bucket: number }; n: number }>([
      { $match: { day: { $gte: day(27) } } },
      {
        $group: {
          _id: { name: "$name", bucket: "$bucket" },
          n: { $sum: "$count" },
        },
      },
      { $sort: { "_id.bucket": 1 } },
    ])
    .toArray();
  const metrics = [
    "LCP",
    "INP",
    "CLS",
    "view_item",
    "add_to_cart",
    "view_cart",
    "begin_checkout",
    "purchase",
  ].map((name) => {
    const samples = buckets.filter((b) => b._id.name === name),
      count = samples.reduce((a, b) => a + b.n, 0);
    let threshold = Math.ceil(count * 0.75);
    const bucket = samples.find((b) => (threshold -= b.n) <= 0)?._id.bucket;
    return {
      name,
      count,
      p75: bucket === undefined ? null : bucket / (name === "CLS" ? 1000 : 1),
    };
  });
  return {
    conflicts,
    clusters: [
      ["fleece hoodie", "fleece tracksuit", "hoodie and sweatpants set"],
      ["matching sweat sets", "wholesale sweatsuits"],
      ["matching sweat sets", "hoodie and sweatpants set", "bulk sweatpants"],
      ["bulk hoodies", "wholesale hoodies"],
    ],
    rows,
    metrics,
    issues,
    monitored: config.monitorOn,
    tested: tested.length,
    total: paths.length,
    last: tested[0]?.date,
    dates: snapshots.map((s) => s._id),
    sync: !config.rankOn
      ? "Off"
      : !configured()
        ? "Missing credentials"
        : syncState?.ok === false
          ? "Sync failed"
          : "Enabled",
    measuring: config.vitalsOn,
    ga: !!config.ga,
    feed: config.shoppingOn ? new URL("/feed.xml/", url).href : "",
    live,
    indexable: process.env.ALLOW_INDEXING === "true",
    variants: catalog.reduce(
      (n, p) => n + colors(p).length * p.sizes.length,
      0,
    ),
  };
}
