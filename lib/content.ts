import { landings } from "./commerce";
import { categories } from "./shop";
export type Entry = {
  kind: "category" | "blog" | "faq" | "landing";
  slug: string;
  title: string;
  body: string;
  published: boolean;
  revision: number;
  rank: number;
  image: string;
  related: string;
  keyword: string;
};
const intro: Record<string, string> = {
  hoodies:
    "Find a fleece hoodie for everyday layering. Compare relaxed pullovers and oversized fits for men and women.",
  sweatpants:
    "Explore fleece sweatpants for men and women, from roomy cargo pockets to wide-leg fleece pants.",
  sets: "Shop matching sweat sets with a coordinated top and bottom. Each set comes in one size for both pieces.",
  shorts:
    "Browse men’s and women’s fleece shorts. Compare lengths, colors and pockets for an easy everyday fit.",
  tracksuits:
    "Explore fleece tracksuits with a zip jacket and matching pants for men and women.",
  shirts:
    "Layer a fleece shirt or overshirt over a tee, or wear it under a jacket on colder days.",
};
const topics: Record<string, string> = {
  hoodies: "fleece hoodie",
  sweatpants: "fleece sweatpants",
  sets: "matching sweat sets",
  shorts: "men’s fleece shorts",
  tracksuits: "fleece tracksuit",
  shirts: "fleece shirt",
};
const guides = [
  [
    "joggers-vs-sweatpants",
    "Joggers vs sweatpants: which fit works for you?",
    "sweatpants",
    "/item-2.webp",
    "The most noticeable difference is at the ankle. Joggers usually taper toward a cuff. Sweatpants can have a cuff, a straight hem or a wide leg. The name alone will not tell you how warm a pair feels. Check the fabric weight and lining separately.\n\nFor a close fit above your sneakers, measure the opening of a cuff you like. Compare the rise and inseam with your favorite pair. A longer inseam will bunch above a tight cuff, while a wide hem may brush the floor.\n\nIf you carry a phone on walks, check the depth of the pockets while sitting down. Cargo pockets can add storage but may change how the fabric drapes.",
  ],
  [
    "french-terry-vs-fleece",
    "French terry vs fleece for everyday layers",
    "hoodies",
    "/item-1.webp",
    "Turn a sweatshirt inside out. French terry usually has visible loops on the inside. Brushed sweatshirt fleece has a raised surface that feels soft against the skin. Both can look smooth on the outside.\n\nWhen you want a layer for a chilly morning, compare the brushed lining and the fabric weight. For a sweatshirt you will keep on indoors, an unbrushed loopback may feel lighter.\n\nGSM measures fabric weight per square meter. It helps compare similar knits but does not measure warmth by itself. Look at the fiber blend, fit and space for a base layer as well.",
  ],
  [
    "how-to-wash-fleece",
    "How to wash fleece hoodies and sweatpants",
    "hoodies",
    "/item-1.webp",
    "Check the care label for the recommended temperature and drying method. Empty the pockets, close zippers and turn printed pieces inside out. Separate dark colors and lint-heavy towels.\n\nIf the label permits machine washing, choose a gentle cycle and a suitable amount of detergent. Give bulky pieces space to move in the drum.\n\nReshape cuffs and waistbands while damp. Dry according to the label and avoid high heat when the instructions call for low heat or air drying. Wash both halves of a matching set on a similar schedule to help keep the colors consistent.",
  ],
  [
    "matching-sweat-sets",
    "Matching sweat sets or separates?",
    "sets",
    "/item-4.webp",
    "Start with the piece that’s harder to fit. If you usually wear a medium hoodie and medium sweatpants, a matching sweat set gives you both in one size. If your top and bottom measurements point to different sizes, pick separates.\n\nCompare your waist measurement with the size guide first. Then check how the hoodie sits through the chest. For a roomier top with a closer fit through the legs, pair an oversized hoodie with straight sweatpants.\n\nIf you prefer a layer that opens in front, look for a fleece tracksuit with a zip jacket.",
  ],
  [
    "fleece-hoodie-fit",
    "How to choose a fleece hoodie that fits",
    "hoodies",
    "/item-1.webp",
    "Lay a favorite hoodie flat. Measure from one underarm seam to the other, then from the shoulder to the hem. Those two measurements will help you explain the fit you want when comparing styles.\n\nUse body measurements for the size guide. Wrap a tape around the fullest part of your chest without pulling it tight. A garment measurement includes room for movement, so it will usually be larger.\n\nFor layering under a jacket, check the sleeves. Extra fabric at a dropped shoulder can bunch inside a narrow jacket sleeve.",
  ],
  [
    "fleece-shorts-or-sweatpants",
    "Fleece shorts or sweatpants for a travel day?",
    "shorts",
    "/item-3.webp",
    "For a warm afternoon with plenty of walking, fleece shorts give you room to move. Check the inseam against a pair you already wear and look at the pocket openings before deciding where to keep your phone.\n\nFor a cool flight or a long drive, fleece sweatpants cover your knees and ankles. Cargo pockets can keep smaller items within reach. Check the closure before trusting a pocket with keys.\n\nPair either option with a separate hoodie if your day includes both air conditioning and time outside.",
  ],
];
const questions = [
  [
    "sets-sizing",
    "Can I order different sizes in a matching sweat set?",
    "sets",
    "Each matching sweat set comes in one size. To mix sizes, choose a fleece hoodie and sweatpants separately.",
  ],
  [
    "cargo",
    "How are cargo fleece sweatpants different?",
    "sweatpants",
    "Cargo styles add pockets along the legs. Check the product photos and description for pocket placement and the shape of the leg.",
  ],
  [
    "shorts-fit",
    "How do I choose a size for fleece shorts?",
    "shorts",
    "Measure your waist where the waistband sits. Compare it with the size guide on the product page. If you prefer a looser fit between sizes, try the larger size.",
  ],
  [
    "care",
    "How should I wash a fleece hoodie?",
    "hoodies",
    "Follow the sewn-in care label. Close any zippers, wash with similar colors and avoid high heat unless the label allows it.",
  ],
  [
    "stock",
    "Why can’t I select a size?",
    "",
    "An unavailable size is sold out. Check another color or return later to see whether stock has changed.",
  ],
];
const base = {
  published: true,
  revision: 0,
  image: "",
  related: "",
  keyword: "",
};
export const defaults: Entry[] = [
  ...Object.entries(landings).map(
    ([slug, [title, related, , , body]], rank) => ({
      ...base,
      slug,
      title,
      related,
      body,
      rank,
      kind: "landing" as const,
      keyword: title.toLowerCase(),
    }),
  ),
  ...Object.entries(categories).map(([slug, title], rank) => ({
    ...base,
    kind: "category" as const,
    slug,
    title,
    body: intro[slug],
    keyword: topics[slug],
    rank,
  })),
  ...guides.map(([slug, title, related, image, body], rank) => ({
    ...base,
    kind: "blog" as const,
    slug,
    title,
    related,
    image,
    body,
    keyword: [
      "joggers-vs-sweatpants",
      "french-terry-vs-fleece",
      "how-to-wash-fleece",
    ].includes(slug)
      ? slug.replaceAll("-", " ")
      : topics[related],
    rank,
  })),
  ...questions.map(([slug, title, related, body], rank) => ({
    ...base,
    kind: "faq" as const,
    slug,
    title,
    related,
    body,
    rank,
  })),
];
export function names(entries: Entry[]): Record<string, string> {
  return Object.fromEntries(
    entries
      .filter((e) => e.kind === "category" && e.published)
      .map((e) => [e.slug, e.title]),
  );
}
