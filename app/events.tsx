"use client";
import { useEffect, useState } from "react";
import { useReportWebVitals } from "next/web-vitals";
let measuring = false;
function send(name: string, value: number) {
  if (measuring)
    void fetch("/api/metrics/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, value }),
      keepalive: true,
      credentials: "omit",
    }).catch(() => {});
}
function vitals({ name, value }: { name: string; value: number }) {
  if (["LCP", "CLS", "INP"].includes(name)) send(name, value);
}
function Monitor() {
  useReportWebVitals(vitals);
  return null;
}
type Target = Window & {
  dataLayer?: IArguments[];
  gtag?: (...args: unknown[]) => void;
};
export function event(name: string, properties: object) {
  const w = window as Target;
  send(name, 1);
  if (w.gtag) w.gtag("event", name, { currency: "USD", ...properties });
}
function start(id: string) {
  const w = window as Target;
  if (w.gtag || !/^G-[A-Z0-9]+$/.test(id)) return;
  const tag = document.createElement("script");
  tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  tag.async = true;
  w.dataLayer = [];
  w.gtag = function () {
    w.dataLayer?.push(arguments);
  };
  w.gtag("js", new Date());
  w.gtag("config", id, {
    page_location: location.origin + location.pathname,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  document.head.appendChild(tag);
}
export function Consent({
  id,
  measure = false,
}: {
  id: string;
  measure?: boolean;
}) {
  const [choice, set] = useState("loading");
  useEffect(() => {
    if (!id && !measure) return;
    try {
      const value = localStorage.getItem("fts-measure") || "";
      measuring = measure && value === "yes";
      set(value);
      if (value === "yes") start(id);
    } catch {}
  }, [id, measure]);
  useEffect(() => {
    if (choice !== "loading") measuring = measure && choice === "yes";
    return () => {
      measuring = false;
    };
  }, [measure, choice]);
  if ((!id && !measure) || choice === "loading") return null;
  function decide(value: string) {
    localStorage.setItem("fts-measure", value);
    set(value);
    if (value === "yes") start(id);
    else if ((window as Target).gtag) location.reload();
  }
  return choice ? (
    <>
      {choice === "yes" && measure && <Monitor />}
      <button onClick={() => set("")}>Analytics preferences</button>
    </>
  ) : (
    <div className="consent">
      <p>
        Allow optional analytics to measure page speed, shopping activity and
        purchases?
      </p>
      <button onClick={() => decide("yes")}>Allow</button>
      <button onClick={() => decide("no")}>Decline</button>
    </div>
  );
}
