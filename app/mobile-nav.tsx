"use client";

import { House, Layers, RectangleHorizontal, Columns2, Store, Shirt, ShoppingBag, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const tabs = [
  ["Home", "/", House],
  ["Shop", "/shop/", Store],
  ["Hoodies", "/custom/", Shirt],
  ["Pants", "/custom/fleece-pants/", Columns2],
  ["Shorts", "/custom/fleece-shorts/", RectangleHorizontal],
  ["Sets", "/custom/fleece-tracksuits/", Layers],
  ["Cart", "/shop/?bag=1", ShoppingBag],
  ["Account", "/account/", UserRound],
] as const;

function currentTab(path: string) {
  if(path.startsWith("/custom/") && (path.includes("sweatpants") || path.includes("fleece-pants")))return "Pants";
  if(path.startsWith("/custom/") && path.includes("fleece-shorts"))return "Shorts";
  if(path.startsWith("/custom/") && (path.includes("tracksuit") || path.includes("sweat-set")))return "Sets";
  const section = path.split("/")[1];
  if (!section) return "Home";
  if (["custom", "bulk-order", "wholesale"].includes(section))
    return "Hoodies";
  if (["account", "track"].includes(section)) return "Account";
  if (
    [
      "help",
      "about",
      "privacy-policy",
      "shipping-policy",
      "returns-exchanges",
      "faq",
      "blog",
    ].includes(section)
  )
    return "";
  return "Shop";
}

export default function MobileNav() {
  const path = usePathname();
  const [count, setCount] = useState(0);
  useEffect(() => {
    function refresh() {
      try {
        const bag = JSON.parse(localStorage.getItem("fts-bag") || "[]");
        setCount(
          bag.reduce(
            (total: number, item: { qty: number }) =>
              total +
              (Number.isInteger(item?.qty) && item.qty > 0 ? item.qty : 0),
            0,
          ),
        );
      } catch {
        setCount(0);
      }
    }
    function change(e: Event) {
      setCount((e as CustomEvent<number>).detail);
    }
    refresh();
    window.addEventListener("fts:bag", change);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("fts:bag", change);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [path]);
  if (path.startsWith("/admin")) return null;
  return (
    <nav className="mobileTabs" aria-label="Mobile shopping">
      {tabs.map(([label, href, Icon]) => {
        const active = currentTab(path) === label;
        return (
          <a
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            aria-label={
              label === "Cart"
                ? "Cart, " + count + (count === 1 ? " item" : " items")
                : label
            }
            onClick={
              label === "Cart"
                ? (e) => {
                    const trigger =
                      document.getElementById("store-bag-trigger");
                    if (
                      trigger &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey
                    ) {
                      e.preventDefault();
                      trigger.click();
                    }
                  }
                : undefined
            }
          >
            <span>
              <Icon
                size={23}
                strokeWidth={active ? 2.4 : 1.9}
                aria-hidden="true"
              />
              {label === "Cart" && count > 0 && (
                <b>{count > 99 ? "99+" : count}</b>
              )}
            </span>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
