import type { Product } from "./shop";
export type Tone = {
  id: string;
  color: string;
  hex: string;
  gallery: string[];
  stock: Record<string, number>;
};
export type Extra = {
  sku?: string;
  barcode?: string;
  cost?: number;
  sale?: number;
  regular?: number;
  hex?: string;
  tones?: Tone[];
  fabric?: string;
  gsm?: number;
  fit?: string;
  care?: string;
  chart?: string;
  modelFit?: string;
  sampleSpecs?: boolean;
  rating?: { average: number; count: number };
  metaTitle?: string;
  metaDescription?: string;
  alt?: string;
};
export function pick(p: Product | undefined, id?: string): Product | undefined {
  if (!p || !id) return p;
  const t = p.tones?.find((x) => x.id === id);
  return t ? { ...p, ...t, image: t.gallery[0] } : undefined;
}
export function colors(p: Product): Tone[] {
  return [
    {
      id: "",
      color: p.color,
      hex: p.hex || "#dde2db",
      gallery: p.gallery?.length ? p.gallery : [p.image],
      stock: p.stock || {},
    },
    ...(p.tones || []),
  ];
}
export const sku = (p: Product, id: string, size: string) =>
  [p.sku || p.slug, id || "base", size].join("-").toUpperCase();
export const cents = (n: number) => Math.round(n * 100);
export const policies = {
  shipping: "Shipping",
  returns: "Returns & exchanges",
  privacy: "Privacy",
  terms: "Terms of sale",
};
export const initial = {
  revision: 0,
  slides: "",
  banner: "",
  logo: "",
  favicon: "",
  hero: "",
  heading: "Fleece in motion",
  tagline: "Heavyweight comfort. Relaxed fits. Made for every day.",
  featured: "",
  arrivals: "",
  email: "",
  phone: "",
  shippingFee: 0,
  freeOver: 0,
  delivery: "",
  expressFee: 0,
  expressDelivery: "",
  tax: true,
  lowStock: 3,
  coupon: "",
  percent: 0,
  minimum: 0,
  ends: "",
  automatic: false,
  chatOn: true,
  chatOnline: false,
  chatHours: "",
  quickReplies: "Thanks for reaching out. How can we help?",
  compareFields: "",
  fitCharts: "",
  mockups: "",
  designPricing: "",
  bulkOn: true,
  bulkMin: 1,
  bulkStyles: "",
  bulkTiers: "",
  methods: "Print,Embroidery,No decoration",
  about: "",
  effective: "",
  shipping: "",
  returns: "",
  returnDays: 0,
  returnFee: "",
  privacy: "",
  terms: "",
  ga: "",
  linksOn: true,
  watchTerms: "",
  shoppingOn: true,
  shoppingLabel: "",
  vitalsOn: false,
  rankOn: false,
  monitorOn: true,
  verification: "",
  homeTitle: "Fleece Tracksuits, Hoodies & Matching Sets | YourTracksuit",
  description:
    "Shop men’s and women’s fleece hoodies, sweatpants, shorts, tracksuits and matching sweat sets.",
  redirects: "",
  notifyLow: true,
  reviewsOn: true,
  photosOn: true,
  recentOn: true,
  pairsOn: true,
  newsletterOn: true,
  remindersOn: true,
  alertsOn: true,
  reminderHours: 24,
  bundles: "",
  quantityFrom: 3,
  quantityOff: 0,
  pointsRate: 0,
  giftsOn: true,
};
export type Config = typeof initial;
export function quote(
  s: Config,
  subtotal: number,
  code: string,
  express = false,
) {
  const matched =
    !!s.percent &&
    (s.automatic ||
      (!!s.coupon && code.trim().toUpperCase() === s.coupon.toUpperCase())) &&
    subtotal >= cents(s.minimum) &&
    (!s.ends || Date.now() < Date.parse(s.ends + "T23:59:59Z"));
  const discount = matched ? Math.round((subtotal * s.percent) / 100) : 0;
  const shipping =
    express && s.expressFee
      ? cents(s.expressFee)
      : s.freeOver && subtotal - discount >= cents(s.freeOver)
        ? 0
        : cents(s.shippingFee);
  return { discount, shipping, due: subtotal - discount + shipping, matched };
}
export function publicConfig(s: Config) {
  return {
    ...s,
    about: "",
    shipping: "",
    returns: "",
    terms: "",
    privacy: "",
    verification: "",
    bulkTiers: "",
    designPricing: "",
    coupon: "",
    redirects: "",
    watchTerms: "",
    mockups: "",
    quickReplies: "",
    fitCharts: "",
  };
}
export function carrierLink(carrier: string, tracking: string) {
  const roots: Record<string, string> = {
    USPS: "https://tools.usps.com/go/TrackConfirmAction?tLabels=",
    UPS: "https://www.ups.com/track?tracknum=",
    FedEx: "https://www.fedex.com/fedextrack/?trknbr=",
    DHL: "https://www.dhl.com/us-en/home/tracking.html?tracking-id=",
  };
  return tracking && Object.hasOwn(roots, carrier)
    ? roots[carrier] + encodeURIComponent(tracking)
    : "";
}
export const landings: Record<
  string,
  [string, string, string, string, string]
> = {
  "womens-fleece-shorts": [
    "Women’s Fleece Shorts",
    "shorts",
    "Women",
    "",
    "Compare the rise and inseam with shorts you already own. A wider hem gives your thighs space when you sit, while a closer cut slips under a longer sweatshirt.",
  ],
  "mens-sweat-sets": [
    "Men’s Sweat Sets",
    "sets",
    "Men",
    "",
    "Choose a coordinated top and bottom for travel. Compare chest width and the relaxed waistband separately, then check where the cuff sits above your sneakers.",
  ],
  "womens-sweat-sets": [
    "Women’s Sweat Sets",
    "sets",
    "Women",
    "",
    "Start with the rise you prefer. Measure the distance from waistband to shoulder to see where the top will finish when you wear the pieces together.",
  ],
  "womens-fleece-tracksuits": [
    "Women’s Fleece Tracksuits",
    "tracksuits",
    "Women",
    "",
    "For a tracksuit you can layer, compare jacket width over your usual tee. Check sleeve reach and room at the hip before deciding on a size.",
  ],
  "mens-fleece-shirts": [
    "Men’s Fleece Shirts",
    "shirts",
    "Men",
    "",
    "For a midlayer under a jacket, check shoulder width and sleeve bulk. Compare the hem length with a favorite shirt worn untucked.",
  ],
  "womens-fleece-shirts": [
    "Women’s Fleece Shirts",
    "shirts",
    "Women",
    "",
    "Choose a fleece shirt for cool mornings. Compare the neckline with your base layer and check where the hem falls over a high waistband.",
  ],
  "mens-fleece-sweatpants": [
    "Men’s Fleece Sweatpants",
    "sweatpants",
    "Men",
    "",
    "Compare the knee width and ankle opening with pants you wear on the move. For a cuffed style, measure the inseam to the top of your shoe.",
  ],
  "womens-fleece-sweatpants": [
    "Women’s Fleece Sweatpants",
    "sweatpants",
    "Women",
    "",
    "Check the waist, hip and rise together. If you prefer a longer leg, measure the inside seam of a pair that clears the ground in your usual shoes.",
  ],
  "mens-fleece-hoodies": [
    "Men’s Fleece Hoodies",
    "hoodies",
    "Men",
    "",
    "Explore men’s pullovers for layering. Check the shoulder fit, sleeve length and available sizes before choosing a hoodie.",
  ],
  "womens-fleece-hoodies": [
    "Women’s Fleece Hoodies",
    "hoodies",
    "Women",
    "",
    "Compare women’s fleece hoodies by fit and color. For an easy layer over a tee, start with a relaxed cut.",
  ],
  "mens-fleece-shorts": [
    "Men’s Fleece Shorts",
    "shorts",
    "Men",
    "",
    "A shorter option for warm days. Compare the inseam and waistband with your favorite pair of shorts.",
  ],
  "fleece-cargo-sweatpants": [
    "Fleece Cargo Sweatpants",
    "sweatpants",
    "",
    "cargo",
    "Find fleece pants with extra pockets. Check the pocket openings and leg shape before choosing your size.",
  ],
  "wide-leg-fleece-sweatpants": [
    "Wide Leg Fleece Sweatpants",
    "sweatpants",
    "",
    "wide leg",
    "Look for a straight fall from the hip and check the inseam against the shoes you plan to wear.",
  ],
  "mens-fleece-tracksuits": [
    "Men’s Fleece Tracksuits",
    "tracksuits",
    "Men",
    "",
    "Pair a zip jacket with coordinated fleece pants. Compare both waist and chest measurements when selecting a set.",
  ],
  "oversized-fleece-hoodies": [
    "Oversized Fleece Hoodies",
    "hoodies",
    "",
    "oversized",
    "Explore roomy hoodies for layering. Check the garment width and sleeve length before sizing up.",
  ],
};
export const aliases: Record<string, string> = {
  "matching-sweat-sets": "sets",
  "sweat-sets": "sets",
  "fleece-hoodies": "hoodies",
  "fleece-sweatpants": "sweatpants",
  "fleece-tracksuits": "tracksuits",
  "fleece-shorts": "shorts",
  "fleece-shirts": "shirts",
};
export function selectLanding(products: Product[], slug: string) {
  const [, category, gender, term] = landings[slug];
  return products.filter(
    (p) =>
      p.category === category &&
      (!gender || p.gender === gender) &&
      [p.name, p.fit]
        .join(" ")
        .toLowerCase()
        .replaceAll("-", " ")
        .includes(term),
  );
}
export function relatedLinks(products: Product[], page: string) {
  return Object.entries(landings).filter(
    ([slug, [, category, gender]]) =>
      (category === page || gender.toLowerCase() === page || page === "shop") &&
      selectLanding(products, slug).length,
  );
}
