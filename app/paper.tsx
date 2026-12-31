import { ChevronRight, Heart, Menu, Search, ShoppingBag, Truck, UserRound } from "lucide-react";
import { preview, live } from "@/lib/server";
import { settings } from "@/lib/config";
import { published } from "@/lib/library";
import { deliveryText } from "@/lib/merchandise";
import { Subscribe } from "./community";
import "./shopping.css";
import "./paper.css";

const nav = [
  ["shop", "Shop All"],
  ["men", "Men"],
  ["women", "Women"],
  ["hoodies", "Hoodies"],
  ["sets", "Sets"],
] as const;
const mobileShopLinks = [
  ...nav,
  ["sweatpants", "Sweatpants"],
  ["shorts", "Shorts"],
  ["tracksuits", "Tracksuits"],
  ["shirts", "Shirts"],
] as const;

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

export default async function Paper({ children }: { children: React.ReactNode }) {
  const s = await settings();
  const entries = await published();
  const shopLinks = mobileShopLinks.filter(([path]) =>
    ["shop", "men", "women"].includes(path) ||
    entries.some((entry) => entry.kind === "category" && entry.slug === path),
  );
  return (
    <div className="paper">
      <div className="announcement">
        <Truck size={16} />
        {s.banner || deliveryText(s) + (live ? "" : " · Collection preview")}
      </div>
      <header className="paperHeader">
        <details className="paperMenu">
          <summary aria-label="Menu">
            <Menu aria-hidden="true" />
          </summary>
          <div className="paperMenuPanel">
            {!preview && <a href="/account/">My account<ChevronRight size={18} aria-hidden="true" /></a>}
            <a href="/blog/">Fleece guides<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/custom/">Custom hoodies<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/custom/fleece-pants/">Custom pants<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/custom/fleece-shorts/">Custom shorts<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/custom/fleece-shirts/">Custom shirts<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/custom/fleece-tracksuits/">Custom tracksuits<ChevronRight size={18} aria-hidden="true" /></a>
            <a href="/faq/">FAQs<ChevronRight size={18} aria-hidden="true" /></a>
            {shopLinks.map(([path, title]) => (
              <a href={`/${path}/`} key={path}>{title}<ChevronRight size={18} aria-hidden="true" /></a>
            ))}
            <a href="/shop/?saved=1">Saved items<Heart size={18} aria-hidden="true" /></a>
          </div>
        </details>
        <Logo src={s.logo} />
        <nav aria-label="Shop categories">
          {nav.filter(([path]) => shopLinks.some(([key]) => key === path)).map(([path, title]) => (
            <a href={`/${path}/`} key={path}>{title}</a>
          ))}
          <a href="/custom/">Custom</a>
        </nav>
        <div className="tools">
          {!preview && <a className="accountLink" href="/account/" aria-label="My account"><UserRound /></a>}
          <a href="/shop/?search=1" aria-label="Search"><Search /></a>
          <a href="/shop/?saved=1" aria-label="Saved items"><Heart /></a>
          <a href="/shop/?bag=1" aria-label="Shopping bag"><ShoppingBag /></a>
        </div>
      </header>
      <main className="paperBody">{children}</main>
      <footer className="storeFooter paperFooter">
        <div className="footerBrand">
          <Logo src={s.logo} />
          <p>{live ? "US store · USD" : "Preview store · Sample products and prices"}</p>
        </div>
        <section aria-labelledby="paper-footer-shop">
          <h2 id="paper-footer-shop">Shop</h2>
          {shopLinks.map(([path, title]) => <a href={`/${path}/`} key={path}>{title}</a>)}
        </section>
        <section aria-labelledby="paper-footer-help">
          <h2 id="paper-footer-help">Help</h2>
          {!preview && <a href="/account/">My account</a>}
          <a href="/size-guide/">Size guide</a>
          <a href="/shipping-policy/">Shipping information</a>
          <a href="/returns-exchanges/">Returns &amp; exchanges</a>
          {!preview && <a href="/track/">Track an order</a>}
          <a href="/faq/">FAQs</a>
          <a href="/help/contact/">Contact us</a>
          <a href="/blog/">Shopping guide</a>
        </section>
        <section aria-labelledby="paper-footer-about">
          <h2 id="paper-footer-about">About</h2>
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
          <a href="/privacy-policy/">Privacy</a>
          <a href="/help/terms/">Terms of sale</a>
        </section>
        <Subscribe />
      </footer>
    </div>
  );
}
