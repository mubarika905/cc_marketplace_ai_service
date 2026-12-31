import { database, preview } from "./server";
import { initial, Config, aliases, landings } from "./commerce";
import { connection } from "next/server";
import { cache } from "react";
export const settings = cache(async (): Promise<Config> => {
  if (preview) return initial;
  await connection();
  if (!process.env.MONGODB_URI) return initial;
  const s = await database()
    .collection<Config & { _id: string }>("settings")
    .findOne({ _id: "store" }, { projection: { _id: 0 } });
  return {
    ...initial,
    ...s,
    homeTitle:
      s?.homeTitle ===
      "Fleece Hoodies, Sweatpants & Matching Sweat Sets | FitTrackSuite"
        ? initial.homeTitle
        : s?.homeTitle || initial.homeTitle,
  };
});
export function redirects(input: string) {
  const rules: Record<string, string> = { ...aliases };
  for (const line of input.split("\n").filter((x) => x.trim())) {
    const [from, to, ...rest] = line.trim().split(/\s+/);
    if (
      rest.length ||
      ![from, to].every((x) => x && /^[a-z0-9][a-z0-9-]{0,89}$/.test(x)) ||
      [
        "account",
        "api",
        "admin",
        "products",
        "faq",
        "blog",
        "help",
        "track",
        "constructor",
        "shop",
        "men",
        "women",
      ].includes(from) ||
      Object.hasOwn(landings, from)
    )
      throw Error("Invalid path");
    rules[from] = to;
  }
  for (const dest of Object.values(rules))
    if (Object.hasOwn(rules, dest)) throw Error("Redirect chains are disabled");
  return rules;
}
