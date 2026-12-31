"use client";

import { newPasswordProps } from "@/lib/password-input";
import { passwordMessage } from "@/lib/password.mjs";
import { RewardsSummary } from "../community";
import { useState, useEffect, useRef } from "react";
import type { Order } from "@/lib/admin/model";
import { OrderTools } from "../order-tools";
import { money } from "@/lib/shop";
import dynamic from "next/dynamic";

const OrderDesign = dynamic(() => import("../custom/order-design"));

async function loadDesign(body: Record<string, unknown>) {
  const response = await fetch("/api/account/", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-FTS-Account": "1" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Design unavailable.");
  return response.json();
}

function CustomerDesign({id}: {id:string}) {
  const [open,setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="under" aria-expanded={open} onClick={()=>setOpen(!open)}>
        {open ? "Hide customization" : "View customization"}
      </button>
      {open && <OrderDesign id={id} api={loadDesign}/>}
    </div>
  );
}
type Customer = {
  verified?: boolean;
  name: string;
  email: string;
  username?: string;
  orders: Order[];
};
const titles = {
  forgot: "Email reset link",
  reset: "Set new password",
  login: "Sign in",
  signup: "Create account",
  change: "Change password",
};
export default function Form() {
  const initialized = useRef(false);
  const events = useRef<BroadcastChannel | null>(null);
  const [token, remember] = useState(""),
    [notice, say] = useState("");
  const [user, set] = useState<Customer | null>(null),
    [mode, switchTo] = useState<keyof typeof titles>("login"),
    [error, fail] = useState(""),
    [busy, wait] = useState(true);
  function go(k: keyof typeof titles) {
    switchTo(k);
    if (k !== "reset") remember("");
    say("");
    fail("");
  }
  async function send(action: string, form?: FormData) {
    wait(true);
    fail("");
    say("");
    try {
      const response = await fetch("/api/account/", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", "X-FTS-Account": "1" },
        body: JSON.stringify({
          ...Object.fromEntries(form ?? []),
          action,
          ...(action === "reset" ? { token } : {}),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!data) throw Error("Account service unavailable. Please try again.");
      if (action === "me" && response.status === 401) {
        set(null);
        return;
      }
      if (!response.ok) {
        if (response.status === 401 && data.signedOut) {
          set(null);
          go("login");
        }
        throw Error(data.error || "Please try again.");
      }
      if (action !== "resend") set(data.email ? data : null);
      go("login");
      say(data.notice || "");
      if (
        ["signup", "login", "logout", "change", "reset"].includes(
          action,
        )
      )
        events.current?.postMessage("refresh");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    function openAccount() {
      const params = new URLSearchParams(location.hash.slice(1));
      if (location.hash) history.replaceState(history.state, "", "/account/");
      if (params.has("verify")) {
        const form = new FormData();
        form.set("token", params.get("verify")!);
        void send("verify", form);
      } else if (params.has("reset")) {
        set(null);
        remember(params.get("reset")!);
        go("reset");
        wait(false);
      } else if (params.has("signup")) {
        set(null);
        go("signup");
        wait(false);
      } else void send("me");
    }
    // A repeated development effect must not consume a one-use link twice.
    if (!initialized.current) {
      initialized.current = true;
      openAccount();
    }
    // Pasting a local link into an already open account tab only changes its hash.
    window.addEventListener("hashchange", openAccount);
    if (typeof BroadcastChannel !== "undefined") {
      events.current = new BroadcastChannel("fts-account");
      events.current.onmessage = () => location.reload();
    }
    const page = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", page);
    return () => {
      window.removeEventListener("pageshow", page);
      window.removeEventListener("hashchange", openAccount);
      events.current?.close();
      events.current = null;
    };
  }, []);
  return (
    <div className="account">
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {user && mode !== "change" ? (
        <>
          <h1>My account</h1>
          <p>
            {user.name} · {user.email}
          </p>
          <RewardsSummary />
          {!user.verified && (
            <button
              className="under"
              disabled={busy}
              onClick={() => send("resend")}
            >
              Verify email
            </button>
          )}
          <h2>My orders</h2>
          {!user.orders.length && (
            <p>Orders placed while signed in will appear here.</p>
          )}
          {user.orders.map((o) => (
            <div className="receipt" key={o.id}>
              <strong>
                {o.code} · {money(o.total / 100)}
              </strong>
              <p>
                {new Date(o.createdAt).toLocaleDateString("en-US")} · {o.status}{" "}
                · {o.fulfillment}
              </p>
              {o.items.map((l) => (
                <p key={l.slug + l.size + l.tone}>
                  {l.name} · {l.color} · {l.size} × {l.qty}
                </p>
              ))}
              {o.hasDesign && <CustomerDesign id={o.id}/>}
              <OrderTools order={o} />
            </div>
          ))}
          <a className="btn dark" href="/shop/">
            Shop the collection
          </a>
          <button
            className="under"
            disabled={busy}
            onClick={() => go("change")}
          >
            Change password
          </button>
          <button
            className="under"
            disabled={busy}
            onClick={() => send("logout")}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <h1>{titles[mode]}</h1>
          <form
            method="post"
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void send(mode, new FormData(e.currentTarget));
            }}
          >
            {mode === "signup" && (
              <label>
                Name
                <input
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={70}
                />
              </label>
            )}
            {mode === "signup" && (
              <label>
                Username (optional)
                <input
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,31}"
                  title="3 to 32 letters, numbers, dots, underscores or hyphens"
                />
              </label>
            )}
            {mode === "reset" ? null : mode !== "change" ? (
              <label>
                {mode === "login" ? "Email or username" : "Email"}
                <input
                  name={mode === "login" ? "identifier" : "email"}
                  autoComplete={mode === "login" ? "username" : "email"}
                  type={mode === "login" ? "text" : "email"}
                  required
                  maxLength={254}
                />
              </label>
            ) : (
              <label>
                Current password
                <input
                  name="current"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label>
                {mode === "login" || mode === "signup"
                  ? "Password"
                  : "New password"}
                <input
                  name="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  type="password"
                  key={mode}
                  {...(mode === "login" ? {} : newPasswordProps)}
                  required
                />
              </label>
            )}
            {mode !== "forgot" && mode !== "login" && (
              <small>
                {passwordMessage} Use an email reset link if you forget your password.
              </small>
            )}
            <button className="btn dark" disabled={busy}>
              {titles[mode]}
            </button>
          </form>
          {mode === "login" ? (
            <>
              <button
                className="under"
                disabled={busy}
                onClick={() => go("forgot")}
              >
                Forgot your password?
              </button>
              <button
                className="under"
                disabled={busy}
                onClick={() => go("signup")}
              >
                Create an account
              </button>
              <a className="under" href="/admin/">Store admin sign-in</a>
            </>
          ) : (
            <button
              className="under"
              disabled={busy}
              onClick={() => go("login")}
            >
              Back
            </button>
          )}
        </>
      )}
    </div>
  );
}
