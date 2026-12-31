"use client";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  ShoppingBag,
  Heart,
  X,
  Menu,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  Truck,
  Undo2,
  Ruler,
  ZoomIn,
  UserRound,
} from "lucide-react";
import {
  Product,
  Line,
  money,
  pages as originalPages,
  itemsFor,
  parseCart,
} from "@/lib/shop";
import { names, type Entry } from "@/lib/content";

import { bundles, offerPrice } from "@/lib/offers";
import { useCommunity, Subscribe, BackInStock } from "./community";
import { Consent, event } from "./events";
import {
  deliveryText,
  productPath,
  pairWith,
  toneSizes,
} from "@/lib/merchandise";
import {
  FitCare,
  Rating,
  ReviewSection,
  ShippingInfo,
  SizeChart,
} from "./product-info";
import type { Review } from "@/lib/reviews";
import {
  policies,
  pick,
  colors,
  quote,
  initial,
  relatedLinks,
  landings,
  selectLanding,
  sku,
  type Config,
} from "@/lib/commerce";
import "./commerce.css";
import { Grid, Listing } from "./catalog-grid";
import { MatchingItems } from "./matching-items";
import { intro, searchStyles, inStock, returnText } from "@/lib/merchandise";
import "./shopping.css";
function Logo({ src }: { src: string }) {
  if (src)
    return (
      <a className="logo" href="/">
        <img className="custommark" src={src} alt="YourTracksuit" />
      </a>
    );
  return (
    <a className="logo" href="/" aria-label="YourTracksuit home">
      <svg viewBox="0 0 46 35" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 1h34l-4 8H9zM8 13h28l-4 8H5zM4 25h13l-4 9H0z"
        />
      </svg>
      YOURTRACKSUIT
    </a>
  );
}
const campaigns = [
  {
    tag: "The fleece collection",
    title: (
      <>
        Fleece in
        <br />
        motion<span>.</span>
      </>
    ),
    desc: "Heavyweight comfort. Relaxed fits. Made for every day.",
    links: [
      ["Shop Men", "men"],
      ["Shop Women", "women"],
    ],
    image: "/campaign.webp",
  },
  {
    tag: "Matching sweat sets",
    title: (
      <>
        Better
        <br />
        together<span>.</span>
      </>
    ),
    desc: "Coordinated hoodies and sweatpants in one easy fit.",
    links: [["Shop Sets", "sets"]],
    image: "/item-4.webp",
  },
  {
    tag: "Fleece shorts",
    title: (
      <>
        Off the
        <br />
        clock<span>.</span>
      </>
    ),
    desc: "Soft fleece, deep pockets and room to move.",
    links: [["Shop Shorts", "shorts"]],
    image: "/item-3.webp",
  },
];
const label = (k: string, pages: Record<string, string>) =>
  (
    ({ men: "Men", women: "Women", sets: "Sweat Sets" }) as Record<
      string,
      string
    >
  )[k] ||
  pages[k]?.replace("Fleece ", "") ||
  k;
function Hero({ catalog, config, shopLinks }: { catalog: Product[]; config: Config; shopLinks: string[] }) {
  const slides = campaigns.filter(
    (s, i) => !i || (shopLinks.includes(s.links[0][1]) && catalog.some((p) => p.category === s.links[0][1])),
  );
  const extra = config.slides.split(",").filter(Boolean);
  const count = slides.length;
  for (const src of extra) slides.push({ ...campaigns[0], image: src });
  const [i, set] = useState(0);
  const s = slides[i];
  return (
    <section className={"hero slide" + i} aria-label="Featured collections">
      <img
        className="campaign"
        {...(i===0&&!config.hero?{srcSet:"/campaign-1280.webp 1280w, /campaign.webp 1983w",sizes:"(max-width: 760px) 1280px, 100vw",width:1983,height:793}:{})}
        src={
          i === 0
            ? config.hero || s.image
            : i >= count
              ? s.image
              : catalog.find((p) => p.category === s.links[0][1])?.image ||
                s.image
        }
        alt=""
        fetchPriority="high"
      />
      <div className="copy" aria-live="polite">
        <div className="eyebrow">{s.tag}</div>
        <h1>
          {(i === 0 || i >= count) && config.heading !== initial.heading
            ? config.heading
            : s.title}
        </h1>
        <p>{!i || i >= count ? config.tagline : s.desc}</p>
        <div className="actions">
          {s.links.map(([label, key]) => (
            <a key={key} className="btn" href={"/" + key + "/"}>
              {label}
            </a>
          ))}
        </div>
      </div>
      <div className="dots">
        {slides.map((item, n) => (
          <button
            key={n}
            aria-label={"Show " + item.tag}
            aria-pressed={n === i}
            onClick={() => set(n)}
          />
        ))}
      </div>
      <div className="slideNav">
        <button
          aria-label="Previous slide"
          onClick={() => set((i + slides.length - 1) % slides.length)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Next slide"
          onClick={() => set((i + 1) % slides.length)}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
const keyOf = (l: Line) => l.slug + ":" + (l.tone || "") + ":" + l.size;
function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}
export default function Store({
  page,
  catalog,
  slug,
  live,
  preview,
  entries,
  reviews = [],
  bestSellers = [],
  config,
}: {
  reviews?: Review[];
  bestSellers?: string[];
  config: Config;
  entries: Entry[];
  page: string;
  catalog: Product[];
  slug?: string;
  live: boolean;
  preview: boolean;
}) {
  const categories = names(entries);
  const pages: Record<string, string> = { ...originalPages, ...categories };
  const short = (k: string) => label(k, pages);
  const category = entries.find(
    (e) => e.kind === "category" && e.slug === page,
  );
  const [bag, setBag] = useState<Line[]>([]),
    [drawer, open] = useState(""),
    [query, search] = useState(""),
    [size, choose] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [receipt, finish] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const isModal = [
    "Photo",
    "Size guide",
    "Shopping guide",
    "Privacy",
    "Order status",
  ].includes(drawer);
  const [tone, tint] = useState(""),
    [coupon, code] = useState(""),
    [email, setEmail] = useState(""),
    [express, rush] = useState(false),
    [offer, apply] = useState("");
  const home = page === "home",
    base = catalog.find((p) => p.slug === slug),
    product = pick(base, tone);
  const landing = Object.hasOwn(landings, page) ? landings[page] : null;
  const copy = entries.find((e) => e.kind === "landing" && e.slug === page);
  const group = product?.category || landing?.[1] || page;
  const links = relatedLinks(catalog, group).filter(
    ([key]) =>
      key !== page &&
      entries.some((e) => e.kind === "landing" && e.slug === key),
  );
  const guides = entries.filter(
    (e) => e.kind === "blog" && e.related === group,
  );
  const orderable = home ? catalog.filter(inStock) : [];
  const chosen = (slugs: string[]) =>
    slugs.flatMap((slug) => orderable.filter((p) => p.slug === slug.trim()));
  const featured = chosen(config.featured.split(","));
  const arrivals = chosen(config.arrivals.split(","));
  const best = chosen(bestSellers);
  const essentials = featured.length
    ? featured
    : orderable
        .filter((p) => !best.includes(p) && !arrivals.includes(p))
        .slice(0, 4);
  const delivery = deliveryText(config);
  const lines = bag
    .map((l) => ({
      ...l,
      item: pick(
        catalog.find((p) => p.slug === l.slug),
        l.tone,
      )!,
    }))
    .filter((l) => l.item);
  const count = lines.reduce((n, l) => n + l.qty, 0),
    total = lines.reduce((n, l) => n + l.item.price * l.qty, 0);
  const subtotal = Math.round(total * 100);
  const community = useCommunity(catalog, slug, config, preview, update, open);
  const { saved, toggle, profile } = community;
  const [gift, enterGift] = useState(""),
    [usePoints, points] = useState(false),
    [credit, record] = useState({ giftUsed: 0, pointsUsed: 0 });
  const priced = lines.map((l) => ({
    slug: l.slug,
    qty: l.qty,
    cents: Math.round(l.item.price * 100),
  }));
  const identity = JSON.stringify([
    bag,
    subtotal,
    coupon.trim(),
    gift.trim(),
    usePoints,
    express,
  ]);
  const discountActive = identity === offer;
  const custom = !!(coupon.trim() || gift.trim() || usePoints);
  const pricing = offerPrice(
    discountActive ? { ...config, coupon: coupon.trim() } : config,
    priced,
    discountActive ? coupon : "",
    express,
  );
  if (discountActive) pricing.due -= credit.giftUsed + credit.pointsUsed;
  async function redeem() {
    wait(true);
    fail("");
    apply("");
    try {
      const res = await fetch("/api/checkout/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quote: true,
          cart: bag,
          coupon,
          express,
          gift,
          usePoints,
        }),
      });
      const result = await res.json();
      if (!res.ok)
        return fail(result.error || "Check your discount and balance.");
      const applied = {
        giftUsed: result.giftUsed || 0,
        pointsUsed: result.pointsUsed || 0,
      };
      if (
        result.due + applied.giftUsed + applied.pointsUsed !==
        offerPrice(
          { ...config, coupon: coupon.trim() },
          priced,
          coupon,
          express,
        ).due
      )
        return fail("Prices changed. Refresh the store.");
      record(applied);
      apply(identity);
    } catch {
      fail("Unable to apply this offer.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("fts:bag", { detail: count }));
  }, [count]);
  function update(next: Line[]) {
    community.saveBag(next);
    setBag(next);
    save("fts-bag", next);
  }
  function pairAdd(items: Line[]) {
    const merged = bag.map((l) => ({ ...l }));
    for (const item of items) {
      const existing = merged.find((l) => keyOf(l) === keyOf(item));
      if (existing) existing.qty++;
      else merged.push(item);
    }
    try {
      update(parseCart(merged, catalog));
      panel("Bag");
      return true;
    } catch {
      community.say(
        "Check sizes and available stock before adding another pair.",
      );
      return false;
    }
  }
  useEffect(() => {
    const stored = load<Line[]>("fts-bag", []);
    try {
      const adjusted = stored.flatMap((line) => {
        const p = pick(
          catalog.find((p) => p.slug === line.slug),
          line.tone,
        );
        if (!p?.sizes.includes(line.size)) return [];
        const qty = Math.min(line.qty, p.stock?.[line.size] ?? 10);
        return qty > 0 ? [{ ...line, qty }] : [];
      });
      const next = adjusted.length ? parseCart(adjusted, catalog) : [];
      if (JSON.stringify(next) !== JSON.stringify(stored)) update(next);
      else setBag(next);
    } catch {
      setBag([]);
    }
    const params = new URLSearchParams(location.search);
    if (base) {
      const id = params.get("color") || "",
        variant = pick(base, id),
        s = params.get("size") || "";
      if (variant) {
        tint(id);
        if (variant.sizes.includes(s)) choose(s);
        event("view_item", {
          value: variant.price,
          items: [
            {
              item_id: base.slug,
              item_variant: variant.color,
              item_name: variant.name,
              price: variant.price,
            },
          ],
        });
      }
    }
    if (params.has("bag")) open("Bag");
    else if (params.has("search")) open("Search");
    else if (params.has("saved")) open("Saved");
    const session = params.get("session_id");
    if (session && live) {
      let stopped = false;
      const confirm = async () => {
        open("Order status");
        for (let i = 0; i < 6 && !stopped; i++) {
          try {
            const r = await fetch(
              "/api/checkout/?id=" + encodeURIComponent(session),
            );
            const paid = r.ok && (await r.json());
            if (paid?.paid) {
              if (!stopped) {
                update([]);
                enterGift("");
                points(false);
                code("");
                apply("");
                if (!preview) void community.sync().catch(() => {});
                finish("Payment confirmed · " + paid.code);
                event("purchase", {
                  transaction_id: paid.code,
                  value: paid.value / 100,
                  items: paid.items,
                });
                history.replaceState(null, "", "/");
              }
              return;
            }
          } catch {}
          await new Promise((r) => setTimeout(r, 2000));
        }
      };
      confirm();
      return () => {
        stopped = true;
      };
    }
  }, [catalog, live]);
  useEffect(() => {
    const d = dialog.current!;
    if(drawer==="Bag") event("view_cart",{});
    if (drawer) {
      if (!d.open) d.showModal();
      const target = searchInput.current ?? d.querySelector("button");
      target?.focus({ preventScroll: true });
    } else d.close();
  }, [drawer]);
  function panel(name: string) {
    fail("");
    search("");
    open(name);
  }
  const [photoIndex, setPhotoIndex] = useState(0);
  const gallery = product?.gallery?.length
    ? product.gallery
    : product
      ? [product.image]
      : [];
  const imageDescription = product
    ? [
        !tone && !photoIndex && product.alt
          ? product.alt
          : product.name + " in " + product.color,
        product.sampleSpecs &&
        !tone &&
        gallery[photoIndex]?.startsWith("/samples/back-")
          ? "Back view"
          : product.sampleSpecs &&
              !tone &&
              gallery[photoIndex]?.startsWith("/samples/detail-")
            ? "Fabric detail"
            : gallery.length > 1
              ? "View " + (photoIndex + 1) + " of " + gallery.length
              : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  function add(p: Product) {
    if (!size) return fail("Select a size to add this item.");
    const line = { slug: p.slug, tone, size, qty: 1 },
      old = bag.find((l) => keyOf(l) === keyOf(line));
    if (old && old.qty >= 10) return fail("Limit of 10 per size.");
    if ((old?.qty ?? 0) >= (p.stock?.[size] ?? 10))
      return fail("No more available in this size.");
    update(
      old
        ? bag.map((l) => (l === old ? { ...l, qty: l.qty + 1 } : l))
        : [...bag, line],
    );
    event("add_to_cart", {
      value: p.price,
      items: [
        {
          item_id: p.slug,
          item_name: p.name,
          item_variant: p.color + " " + size,
          price: p.price,
          quantity: 1,
        },
      ],
    });
    panel("Bag");
  }
  function adjust(l: Line, n: number) {
    update(
      bag
        .map((b) =>
          keyOf(b) === keyOf(l) ? { ...b, qty: Math.min(10, b.qty + n) } : b,
        )
        .filter((b) => b.qty > 0),
    );
  }
  async function checkout() {
    if (custom && !discountActive)
      return fail("Apply your code again or clear the field.");
    event("begin_checkout", {
      value: pricing.due / 100,
      items: lines.map((l) => ({
        item_id: l.slug,
        item_name: l.item.name,
        quantity: l.qty,
        price: l.item.price,
      })),
    });
    wait(true);
    fail("");
    try {
      let result;
      if (preview)
        result = {
          code: "DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
        };
      else {
        const r = await fetch("/api/checkout/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cart: bag,
            expectedTotal: pricing.due,
            coupon: discountActive ? coupon : "",
            gift,
            usePoints,
            express,
            email,
          }),
        });
        if (r.status === 422) return fail((await r.json()).error);
        if (r.status === 409 || r.status === 400)
          return fail(
            "Prices or availability changed. Refresh and check your bag.",
          );
        if (r.status === 429)
          return fail("Please wait one minute before trying again.");
        if (!r.ok) throw Error();
        result = await r.json();
      }
      if (live && result.url) {
        location.assign(result.url);
        return;
      }
      if (!result.code) throw Error();
      finish(result.code);
      update([]);
      enterGift("");
      points(false);
      code("");
      apply("");
      if (!preview) void community.sync().catch(() => {});
      open("Order status");
    } catch {
      fail("Unable to check out. Refresh the page and try again.");
    } finally {
      wait(false);
    }
  }
  const heart = (p: Product) => (
    <button
      className="fav"
      aria-label={(saved.includes(p.slug) ? "Unsave " : "Save ") + p.name}
      aria-pressed={saved.includes(p.slug)}
      onClick={() => toggle(p.slug)}
    >
      <Heart fill={saved.includes(p.slug) ? "currentColor" : "none"} />
    </button>
  );
  function cards(list: Product[]) {
    return <Grid products={list} save={heart} />;
  }
  const hits =
    drawer === "Search"
      ? searchStyles(catalog, query)
      : drawer === "Saved"
        ? searchStyles(
            catalog.filter((p) => saved.includes(p.slug)),
            "",
          )
        : [];
  const related = product ? pairWith(product, catalog) : [];
  const shopLinks = ["shop", "men", "women", ...Object.keys(categories).filter((key) =>
    entries.some((entry) => entry.kind === "category" && entry.slug === key),
  )];
  const pairIds = product && config.pairsOn
    ? [...bundles(config).filter((rule) => rule.first === product.slug || rule.second === product.slug)
        .map((rule) => rule.first === product.slug ? rule.second : rule.first), ...profile.pairs]
    : [];
  const matches = [...related, ...catalog.filter((item) => pairIds.includes(item.slug) && item.slug !== product?.slug && inStock(item))]
    .filter((item, index, list) => list.findIndex((candidate) => candidate.slug === item.slug) === index);
  const options = base ? colors(base) : [];
  const available = base
    ? options.filter((t) => toneSizes(base, t).length)
    : [];
  const soldOut = !!base && !available.some((t) => t.id === tone);
  const unavailableSize = !!size && product?.stock?.[size] === 0;
  function selectVariant(color: string, selected: string) {
    if (!base) return;
    if (color !== tone) setPhotoIndex(0);
    tint(color);
    choose(selected);
    fail("");
    const next = new URL(location.href);
    if (color) next.searchParams.set("color", color);
    else next.searchParams.delete("color");
    if (selected) next.searchParams.set("size", selected);
    else next.searchParams.delete("size");
    history.replaceState(history.state, "", next);
  }
  return (
    <>
      <div className="announcement">
        <Truck size={16} />
        {config.banner || delivery + (live ? "" : " · Collection preview")}
      </div>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => panel("Menu")}
        >
          <Menu />
        </button>
        <Logo src={config.logo} />
        <nav>
          {["shop", "men", "women", "hoodies", "sets"].filter((key) => shopLinks.includes(key)).map((k) => (
            <a
              key={k}
              aria-current={page === k ? "page" : undefined}
              href={"/" + k + "/"}
            >
              {k === "sets" ? "Sets" : short(k)}
            </a>
          ))}
          <a href="/custom/">Custom</a>
        </nav>
        <div className="tools">
          {!preview && (
            <a className="accountLink" href="/account/" aria-label="My account">
              <UserRound />
            </a>
          )}
          <button aria-label="Search" onClick={() => panel("Search")}>
            <Search />
          </button>
          <button aria-label="Saved items" onClick={() => panel("Saved")}>
            <Heart fill={saved.length ? "currentColor" : "none"} />
          </button>
          <button
            id="store-bag-trigger"
            aria-label={"Shopping bag, " + count + " items"}
            onClick={() => panel("Bag")}
          >
            <ShoppingBag />
            <b>{count}</b>
          </button>
        </div>
      </header>
      <main>
        {community.notice && (
          <div className="storeNotice" role="status">
            {community.notice}
            <button onClick={() => community.say("")}>Dismiss</button>
          </div>
        )}
        {home ? (
          <>
            <Hero catalog={catalog} config={config} shopLinks={shopLinks} />
            <div className="shopBenefits">
              <a href="/help/shipping/">
                <Truck />
                {delivery}
              </a>
              <a href="/help/returns/">
                <Undo2 />
                {returnText(config)}
              </a>
              <a href="/blog/">
                <Ruler />
                Fleece &amp; fit guides
              </a>
            </div>
            <section className="section">
              <div className="row">
                <h2>Shop by category</h2>
                <a className="under" href="/shop/">
                  Shop all
                </a>
              </div>
              <div className="grid cats">
                {Object.keys(categories)
                  .filter((k) => shopLinks.includes(k) && catalog.some((p) => p.category === k))
                  .map((k) => {
                    const p =
                      orderable.find((p) => p.category === k) ||
                      catalog.find((p) => p.category === k);
                    return (
                      p && (
                        <a key={k} href={"/" + k + "/"}>
                          <img src={p.image} alt="" loading="lazy" />
                          <h3>{short(k)}</h3>
                        </a>
                      )
                    );
                  })}
              </div>
            </section>
            {[
              { title: "New arrivals", items: arrivals },
              { title: "Best sellers", items: best },
              { title: "Everyday essentials", items: essentials },
            ].map(
              ({ title, items }) =>
                items.length > 0 && (
                  <section className="section" key={title}>
                    <div className="row">
                      <h2>{title}</h2>
                      <a className="under" href="/shop/">
                        View all
                      </a>
                    </div>
                    {cards(items)}
                  </section>
                ),
            )}
            {shopLinks.includes("tracksuits") && orderable.some((p) => p.category === "tracksuits") && (
              <section className="feature">
                <img
                  loading="lazy"
                  src={
                    orderable.find((p) => p.category === "tracksuits")?.image ||
                    "/item-9.webp"
                  }
                  alt="Zip fleece tracksuit"
                />
                <div>
                  <div className="eyebrow">The full fit</div>
                  <h2>On track.</h2>
                  <p>
                    Zip up the jacket. Pull on the matching pants. Wear them
                    together or split the set.
                  </p>
                  <a href="/tracksuits/" className="btn">
                    Shop Tracksuits
                  </a>
                </div>
              </section>
            )}
            {reviews.length > 0 && (
              <section className="section">
                <h2>From our customers</h2>
                <div className="feedbackList">
                  {reviews.map((r, i) => {
                    const item = catalog.find((p) => p.slug === r.slug);
                    return (
                      item && (
                        <blockquote key={i}>
                          <span className="rating">
                            {r.stars} / 5 ·{" "}
                            {live ? "Verified purchase" : "Demo order"}
                          </span>
                          <p>“{r.text}”</p>
                          <a
                            className="under"
                            href={productPath(item) + "#reviews"}
                          >
                            {item.name}
                          </a>
                        </blockquote>
                      )
                    );
                  })}
                </div>
              </section>
            )}
          </>
        ) : product ? (
          <>
            <div
              role="navigation"
              aria-label="Breadcrumb"
              className="crumbTrail"
            >
              <a href="/">Home</a>
              <ChevronRight />
              <a href={shopLinks.includes(product.category) ? "/" + product.category + "/" : "/shop/"}>
                {shopLinks.includes(product.category) ? categories[product.category] : "Shop all"}
              </a>
              <ChevronRight />
              <span aria-current="page">{product.name}</span>
            </div>
            <section className="detail">
              <div className="gallery">
                <button
                  className="zoom"
                  aria-label="Enlarge photo"
                  onClick={() => panel("Photo")}
                >
                  <img src={gallery[photoIndex]} alt={imageDescription} />
                  <ZoomIn />
                </button>
                {gallery.length > 1 && (
                  <div className="thumbnails">
                    {gallery.map((src, i) => (
                      <button
                        key={src}
                        onClick={() => setPhotoIndex(i)}
                        aria-pressed={i === photoIndex}
                        aria-label={"View image " + (i + 1)}
                      >
                        <img src={src} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="description">
                <h1>{product.name}</h1>
                <p className="price">
                  {product.sale ? <del>{money(product.regular!)} </del> : null}
                  {money(product.price)}
                </p>
                {product.rating && (
                  <a href="#reviews" className="reviewLink">
                    <Rating p={product} /> Read reviews
                  </a>
                )}
                <p>{product.description}</p>
                <a className="btn dark" href={"/custom/" + product.slug + "/"}>Customize item →</a>
                <strong>Color · {product.color}</strong>
                {base && base.tones?.length ? (
                  <div className="swatches">
                    {colors(base).map((t) => (
                      <button
                        key={t.id}
                        aria-pressed={t.id === tone}
                        onClick={() => selectVariant(t.id, size)}
                      >
                        <i style={{ background: t.hex }} />
                        {t.color}
                        {!toneSizes(base, t).length ? " · Sold out" : ""}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div aria-live="polite" className="variantMessage">
                  {soldOut && available.length > 0 && (
                    <p>
                      {product.color} is sold out. Available in{" "}
                      {available.map((t, i) => (
                        <span key={t.id}>
                          {i ? ", " : ""}
                          <button
                            className="under"
                            onClick={() => selectVariant(t.id, size)}
                          >
                            {t.color}
                          </button>
                        </span>
                      ))}
                      .
                    </p>
                  )}
                  {unavailableSize && !soldOut && (
                    <p>
                      Size {size} is sold out in {product.color}. Choose another
                      size or color.
                    </p>
                  )}
                  {size && <small>SKU {sku(product, tone, size)}</small>}
                </div>
                <div className="row">
                  <strong>Size</strong>
                  <a className="under" href={"/size-guide/?style="+product.slug}>Find my size</a> <button className="under" onClick={() => panel("Size guide")}>
                    Size guide
                  </button>
                </div>
                <div className="sizes">
                  {product.sizes.map((s) => (
                    <button
                      key={s}
                      disabled={product.stock?.[s] === 0}
                      title={product.stock?.[s] === 0 ? "Sold out" : undefined}
                      aria-pressed={s === size}
                      onClick={() => selectVariant(tone, s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {!drawer && error && <p role="alert">{error}</p>}
                <div className="buy">
                  <button
                    className="btn dark"
                    disabled={soldOut || unavailableSize}
                    onClick={() => add(product)}
                  >
                    {soldOut
                      ? "Sold out"
                      : unavailableSize
                        ? "Size sold out"
                        : "Add to bag"}
                  </button>
                  {heart(product)}
                </div>
                {!preview && config.alertsOn && (
                  <BackInStock
                    key={tone}
                    p={product}
                    tone={tone}
                    verified={profile.verified}
                  />
                )}
                {config.quantityOff > 0 && (
                  <p className="offerNote">
                    Save {config.quantityOff}% when you buy{" "}
                    {config.quantityFrom} or more items. Best offer applies.
                  </p>
                )}
                <ShippingInfo config={config} live={live} />
                <FitCare p={product} />
              </div>
            </section>
            {matches.length > 0 && (
              <MatchingItems key={product.slug + ":" + tone + ":" + size} base={product} matches={matches} tone={tone} initialSize={size} add={pairAdd} config={config} />
            )}
            {config.reviewsOn && (
              <ReviewSection reviews={reviews} live={live} preview={preview} />
            )}
          </>
        ) : (
          <section className="section listing">
            <div
              role="navigation"
              aria-label="Breadcrumb"
              className="crumbTrail"
            >
              <a href="/">Home</a>
              <ChevronRight />
              {landing && (
                <>
                  <a href={"/" + group + "/"}>{categories[group]}</a>
                  <ChevronRight />
                </>
              )}
              <span aria-current="page">{copy?.title || pages[page]}</span>
            </div>
            <h1>{copy?.title || pages[page]}</h1>
            {landing && (
              <p>
                {copy?.body}{" "}
                <a href={"/" + group + "/"} className="under">
                  All {categories[group]}
                </a>
              </p>
            )}
            {category && (
              <p
                style={{
                  maxWidth: 700,
                  margin: "18px 0",
                  whiteSpace: "pre-line",
                }}
              >
                {category.body}
              </p>
            )}
            {intro[page] && <p className="collectionIntro">{intro[page]}</p>}
            <Listing
              products={
                landing ? selectLanding(catalog, page) : itemsFor(catalog, page)
              }
              save={heart}
              categories={categories}
              featured={config.featured.split(",")}
            />
          </section>
        )}
        {config.linksOn && (links.length > 0 || guides.length > 0) && (
          <section className="section discover">
            <h2>Explore more</h2>
            {links.map(([slug, [title]]) => (
              <a key={slug} href={"/" + slug + "/"}>
                {entries.find((e) => e.kind === "landing" && e.slug === slug)
                  ?.title || title}
              </a>
            ))}
            {guides.slice(0,3).map((e) => (
              <a key={e.slug} href={"/blog/" + e.slug + "/"}>
                {e.title}
              </a>
            ))}
          </section>
        )}
        {config.recentOn && community.recent.length > 0 && (
          <section className="section">
            <div className="row">
              <h2>Recently viewed</h2>
              <button className="under" onClick={community.clear}>
                Clear
              </button>
            </div>
            {cards(community.recent)}
          </section>
        )}
      </main>
      <footer className="storeFooter">
        <div className="footerBrand">
          <Logo src={config.logo} />
          <p>
            {live
              ? "US store · USD"
              : "Preview store · Sample products and prices"}
          </p>
        </div>
        <section aria-labelledby="footer-shop-title">
          <h2 id="footer-shop-title">Shop</h2>
          {shopLinks.map((k) => (
            <a href={"/" + k + "/"} key={k}>
              {k === "sets" ? "Sets" : short(k)}
            </a>
          ))}
          <CompareBar />
        </section>
        <section aria-labelledby="footer-help-title">
          <h2 id="footer-help-title">Help</h2>
          {!preview && <a href="/account/">My account</a>}
          <a href="/size-guide/">Size guide</a>
          <a href={pathFor("shipping")}>Shipping information</a>
          <a href={pathFor("returns")}>Returns &amp; exchanges</a>
          {!preview && <a href="/track/">Track an order</a>}
          <a href="/faq/">FAQs</a>
          <a href={pathFor("contact")}>Contact us</a>
          <button onClick={() => panel("Shopping guide")}>Shopping guide</button>
          <Consent id={config.ga} measure={config.vitalsOn} />
        </section>
        <section aria-labelledby="footer-about-title">
          <h2 id="footer-about-title">About</h2>
          <a href="/about/">Our story</a>
          <a href="/custom/">Custom hoodies</a>
          <a href="/custom/fleece-pants/">Custom pants</a>
          <a href="/custom/fleece-shorts/">Custom shorts</a>
          <a href="/custom/fleece-shirts/">Custom shirts</a>
          <a href="/custom/fleece-tracksuits/">Custom tracksuits</a>
          <a href="/blog/">Fleece guides</a>
          <a href="/compare/">Compare styles</a>
          <a href="/wholesale/">Wholesale</a>
          <a href="/bulk-order/">Bulk orders</a>
          {Object.entries({ privacy: policies.privacy, terms: policies.terms }).map(
            ([k, v]) => (
              <a href={pathFor(k)} key={k}>
                {v}
              </a>
            ),
          )}
        </section>
        <Subscribe />
      </footer>
      <dialog
        ref={dialog}
        className={isModal ? "storePanel modal" : "storePanel drawer"}
        data-panel={drawer}
        aria-label={drawer || "Store"}
        onCancel={() => panel("")}
        onClick={(e) => {
          if (e.target === dialog.current) panel("");
        }}
      >
        <div className="inside">
          <div className="panelHeader">
            <h2>
              {drawer === "Bag" ? "Shopping bag (" + count + ")" : drawer}
            </h2>
            <button
              className="panelClose"
              aria-label="Close"
              onClick={() => panel("")}
            >
              <X size={21} />
            </button>
          </div>
          {drawer === "Search" && (
            <div className="searchField">
              <Search size={19} aria-hidden="true" />
              <input
                ref={searchInput}
                type="search"
                aria-label="Search products"
                value={query}
                placeholder="Style, color, size or SKU"
                onChange={(e) => search(e.target.value)}
              />
              {query && (
                <button
                  aria-label="Clear search"
                  onClick={() => {
                    search("");
                    searchInput.current?.focus();
                  }}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          )}
          <div className="panelBody" key={drawer}>
            {drawer === "Photo" && product && (
              <img src={gallery[photoIndex]} alt={imageDescription} />
            )}
            {drawer === "Menu" && (
              <div className="menu">
                {!preview && <a href="/account/">My account</a>}
                <a href="/blog/">Fleece guides</a>
                <a href="/custom/">Custom hoodies</a>
          <a href="/custom/fleece-pants/">Custom pants</a>
          <a href="/custom/fleece-shorts/">Custom shorts</a>
          <a href="/custom/fleece-shirts/">Custom shirts</a>
          <a href="/custom/fleece-tracksuits/">Custom tracksuits</a>
                <a href="/faq/">FAQs</a>
                {shopLinks.map(
                  (k) => (
                    <a href={"/" + k + "/"} key={k}>
                      {pages[k]}
                      <ChevronRight size={18} aria-hidden="true" />
                    </a>
                  ),
                )}
                <button onClick={() => panel("Saved")}>
                  Saved items <Heart size={18} aria-hidden="true" />
                </button>
              </div>
            )}
            {(drawer === "Search" || drawer === "Saved") && (
              <>
                {drawer === "Saved" && !preview && (
                  <p className="wishStatus">
                    {profile.member ? (
                      "Saved to your account."
                    ) : (
                      <a className="under" href="/account/">
                        Sign in to sync saved items
                      </a>
                    )}
                  </p>
                )}
                {hits.map(({ p, t, size: matchedSize }) => (
                  <div key={p.slug} className="mini">
                    <a href={productPath(p, t.id, matchedSize)}>
                      <img src={t.gallery[0]} alt="" />
                      <div>
                        {p.name}
                        <small>
                          {t.color} {matchedSize} · {money(p.price)}
                          {!toneSizes(p, t).length ||
                          (matchedSize &&
                            !toneSizes(p, t).includes(matchedSize))
                            ? " · Sold out"
                            : ""}
                        </small>
                      </div>
                    </a>
                    {heart(p)}
                  </div>
                ))}
                {!hits.length && (
                  <p>
                    {drawer === "Saved"
                      ? "Tap the heart on a style to save it here."
                      : "No styles found. Try a different search."}
                  </p>
                )}
              </>
            )}
            {(drawer === "Bag" || drawer === "Demo checkout") && (
              <>
                {!count ? (
                  <>
                    <p>Your bag is empty.</p>
                    <a className="btn dark" href="/shop/">
                      Shop all
                    </a>
                  </>
                ) : (
                  <>
                    {lines.map((l) => (
                      <div className="mini bagLine" key={keyOf(l)}>
                        <img src={l.item.image} alt="" />
                        <div>
                          <a href={productPath(l.item, l.tone, l.size)}>
                            {l.item.name}
                          </a>
                          <small>
                            {l.item.color} · {l.size}
                          </small>
                          {drawer !== "Bag" && <small>Qty {l.qty}</small>}
                        </div>
                        <strong>{money(l.item.price * l.qty)}</strong>
                        {drawer === "Bag" && (
                          <div className="qty">
                            <div className="stepper">
                              <button
                                aria-label="Decrease quantity"
                                onClick={() => adjust(l, -1)}
                              >
                                <Minus size={15} />
                              </button>
                              {l.qty}
                              <button
                                aria-label="Increase quantity"
                                disabled={
                                  l.qty >= (l.item.stock?.[l.size] ?? 10)
                                }
                                onClick={() => adjust(l, 1)}
                              >
                                <Plus size={15} />
                              </button>
                            </div>
                            <button
                              className="under"
                              onClick={() => adjust(l, -l.qty)}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    <div className="row">
                      <strong>Subtotal</strong>
                      <strong>{money(total)}</strong>
                    </div>
                    <div className="deliveryForm">
                      {!preview &&
                        (config.giftsOn ||
                          profile.points > 0 ||
                          (config.percent > 0 && !config.automatic)) && (
                          <details className="credits">
                            <summary>Apply a code or use rewards</summary>
                            <small>
                              Cards and points leave at least $0.50 of
                              merchandise payable. Unused credit stays
                              available.
                            </small>
                            {config.percent > 0 && !config.automatic && (
                              <input
                                aria-label="Promo code"
                                placeholder="Promo code"
                                value={coupon}
                                onChange={(e) => code(e.target.value)}
                              />
                            )}
                            {config.giftsOn && (
                              <input
                                aria-label="Gift card code"
                                autoComplete="off"
                                placeholder="Gift card code"
                                value={gift}
                                onChange={(e) => enterGift(e.target.value)}
                              />
                            )}
                            {profile.points > 0 && (
                              <label>
                                <input
                                  type="checkbox"
                                  checked={usePoints}
                                  onChange={(e) => points(e.target.checked)}
                                />{" "}
                                Use points · {money(profile.points / 100)}{" "}
                                available
                              </label>
                            )}
                            <button disabled={busy || !custom} onClick={redeem}>
                              {discountActive ? "Applied" : "Apply"}
                            </button>{" "}
                            {custom && (
                              <button
                                onClick={() => {
                                  enterGift("");
                                  points(false);
                                  code("");
                                  apply("");
                                }}
                              >
                                Clear
                              </button>
                            )}
                          </details>
                        )}
                      {custom && !discountActive && (
                        <small>
                          Apply your credits or clear them before checkout.
                        </small>
                      )}
                      {config.quantityOff > 0 &&
                        count < config.quantityFrom && (
                          <small>
                            Add {config.quantityFrom - count} more to qualify
                            for {config.quantityOff}% off.
                          </small>
                        )}
                      {config.expressFee > 0 ? (
                        <select
                          value={express ? "express" : "standard"}
                          aria-label="Delivery speed"
                          onChange={(e) => rush(e.target.value === "express")}
                        >
                          <option value="standard">
                            Standard · {config.delivery || "US delivery"}
                          </option>
                          <option value="express">
                            Express ·{" "}
                            {config.expressDelivery || money(config.expressFee)}
                          </option>
                        </select>
                      ) : (
                        <p>{delivery}</p>
                      )}
                      {discountActive && credit.giftUsed > 0 && (
                        <div>
                          Gift card
                          <strong>−{money(credit.giftUsed / 100)}</strong>
                        </div>
                      )}
                      {discountActive && credit.pointsUsed > 0 && (
                        <div>
                          Points
                          <strong>−{money(credit.pointsUsed / 100)}</strong>
                        </div>
                      )}
                      {pricing.discount > 0 && (
                        <div>
                          {pricing.reason || "Discount"}{" "}
                          <strong>−{money(pricing.discount / 100)}</strong>
                        </div>
                      )}
                      <div>
                        Shipping{" "}
                        <strong>{money(pricing.shipping / 100)}</strong>
                      </div>
                      <div>
                        <strong>Total before tax</strong>
                        <strong>{money(pricing.due / 100)}</strong>
                      </div>
                      {config.pointsRate > 0 && (
                        <small>
                          Earn {config.pointsRate} points per eligible dollar
                          when signed in.
                        </small>
                      )}
                      {!preview &&
                        profile.verified &&
                        config.remindersOn &&
                        drawer === "Bag" && (
                          <label className="remind">
                            <input
                              type="checkbox"
                              checked={profile.remind}
                              onChange={(e) =>
                                community.reminder(e.target.checked, bag)
                              }
                            />{" "}
                            Email me a reminder if I leave items in my bag.
                          </label>
                        )}
                      {!preview && drawer === "Demo checkout" && (
                        <input
                          type="email"
                          placeholder="Email for demo order (optional)"
                          aria-label="Email for demo order"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      )}
                      <p>
                        {live
                          ? "Final total shown at checkout."
                          : "Demo checkout only. No payment or shipment."}
                      </p>
                    </div>
                    <button
                      className="btn dark"
                      disabled={busy}
                      onClick={() =>
                        !live && drawer === "Bag"
                          ? panel("Demo checkout")
                          : checkout()
                      }
                    >
                      {busy
                        ? "Processing…"
                        : live
                          ? "Checkout"
                          : drawer === "Bag"
                            ? "Review demo order"
                            : "Place demo order"}
                    </button>
                    {drawer === "Demo checkout" && (
                      <button
                        disabled={busy}
                        className="under"
                        onClick={() => panel("Bag")}
                      >
                        Edit bag
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            {drawer === "Order status" && (
              <>
                <p>
                  {receipt && <Check />}{" "}
                  {receipt ||
                    "Awaiting payment confirmation. Refresh to check again."}
                </p>
                {!live && <p>Demo complete. Nothing was charged or shipped.</p>}
                <a href="/shop/" className="btn dark">
                  Continue shopping
                </a>
              </>
            )}
            {drawer === "Size guide" &&
              (product?.chart ? (
                <SizeChart p={product} />
              ) : live ? (
                <p>
                  Contact us for measurements before ordering.{" "}
                  <a className="under" href="/help/contact/">
                    Ask about sizing
                  </a>
                </p>
              ) : (
                <>
                  <p>
                    Sample body measurements in inches. Choose the larger size
                    for a roomier fit.
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Size</th>
                        <th>Chest</th>
                        <th>Waist</th>
                      </tr>
                    </thead>
                    <tbody>
                      {["XS", "S", "M", "L", "XL", "XXL"].map((s, i) => (
                        <tr key={s}>
                          <td>{s}</td>
                          <td>
                            {30 + i * 4}–{34 + i * 4}
                          </td>
                          <td>
                            {24 + i * 4}–{28 + i * 4}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              ))}
            {drawer === "Shopping guide" && (
              <p>
                Select your size before adding a style to your bag. Matching
                sets include a top and bottom in the same size.{" "}
                {live
                  ? "Checkout is available to US shipping addresses."
                  : "All items are samples. Demo checkout uses no payment or delivery information."}
              </p>
            )}
            {drawer === "Privacy" && (
              <p>
                Guest favorites stay in this browser. Sign in to sync favorites
                and opt into bag reminders.{" "}
                {live
                  ? "Order and delivery details are recorded to process your purchase. Payment details are handled through secure hosted checkout."
                  : "Demo orders may record product selections and quantities. No payment is required."}
              </p>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}
import {pathFor} from "@/lib/info";
import {CompareBar} from "./fit";
