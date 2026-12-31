import assert from "node:assert/strict";
import { readRanks } from "../lib/admin/search";
process.env.GSC_PROPERTY = "sc-domain:example.test";
const original = globalThis.fetch;
try {
  globalThis.fetch = async (input, init) => {
    if (String(input) === "https://oauth2.googleapis.com/token")
      return Response.json({ access_token: "offline" });
    assert.ok(
      String(input).includes("sc-domain%3Aexample.test/searchAnalytics/query"),
    );
    const body = JSON.parse(String(init?.body));
    assert.equal(body.dimensionFilterGroups[0].filters[0].expression, "usa");
    assert.equal(
      Date.parse(body.endDate) - Date.parse(body.startDate),
      27 * 86400000,
    );
    assert.equal(
      new Headers(init?.headers).get("Authorization"),
      "Bearer offline",
    );
    return Response.json({
      rows: [
        {
          keys: ["women’s fleece shorts"],
          position: 9,
          clicks: 1,
          impressions: 10,
        },
        {
          keys: ["womens fleece shorts"],
          position: 5,
          clicks: 3,
          impressions: 30,
        },
        { keys: ["untracked query"], position: 1, clicks: 9, impressions: 30 },
      ],
    });
  };
  const keys = new Set(["womens fleece shorts"]);
  assert.deepEqual(await readRanks(keys), [
    {
      keyword: "womens fleece shorts",
      position: 6,
      clicks: 4,
      impressions: 40,
    },
  ]);
  globalThis.fetch = async () => new Response(null, { status: 401 });
  await assert.rejects(readRanks(keys));
  console.log(
    "Mocked Search Console country, dates, weighted positions, query filtering and token failure passed",
  );
} finally {
  globalThis.fetch = original;
}
