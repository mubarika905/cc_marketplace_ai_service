"use client";

import { newPasswordProps } from "@/lib/password-input";
import { passwordMessage } from "@/lib/password.mjs";
import { useState, type ReactNode } from "react";
import { ChevronRight, Plus, Search, Upload } from "lucide-react";
import { Dialog } from "./dashboard";
import type { Entry } from "@/lib/content";
import type { Member, Data } from "@/lib/admin/model";
type Props = {
  tab: string;
  data: Data;
  busy: boolean;
  msg: ReactNode;
  submit: (p: Record<string, unknown>) => Promise<unknown>;
  upload: (f: File) => Promise<string>;
  run: (fn: () => Promise<void>) => Promise<void>;
  refresh: () => Promise<void>;
  tell: (s: string) => void;
  reset: () => void;
};
export function Workspace({
  tab,
  data,
  busy,
  msg,
  submit,
  upload,
  run,
  refresh,
  tell,
  reset,
}: Props) {
  const [entry, set] = useState<Entry | null>(null),
    [member, edit] = useState<Member | null>(null),
    [creating, start] = useState(false),
    [query, search] = useState(""),
    [customerDraft, setCustomerDraft] = useState({
      name: "",
      email: "",
      username: "",
      password: "",
    }),
    [addingCustomer, setAddingCustomer] = useState(false),
    [changingPassword, setChangingPassword] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const customers = tab === "Customers",
    images = tab === "Images",
    kind =
      tab === "Landing pages"
        ? "landing"
        : tab === "Blog"
          ? "blog"
          : tab === "FAQs"
            ? "faq"
            : "category";
  const label =
    kind === "landing"
      ? "landing page"
      : kind === "faq"
        ? "FAQ"
        : kind === "blog"
          ? "post"
          : "category";
  const match = (s: string) => s.toLowerCase().includes(query.toLowerCase());
  const users = data.users.filter((u) =>
    match(u.email + " " + u.name + " " + (u.username || "")),
  );
  const rows = data.entries.filter(
    (e) => e.kind === kind && match([e.title, e.keyword, e.slug].join(" ")),
  );
  const close = () => {
    if (!busy) {
      edit(null);
      set(null);
      setAddingCustomer(false);
      setCustomerDraft({ name: "", email: "", username: "", password: "" });
      setConfirmDelete(false);
      setChangingPassword(false);
      reset();
    }
  };
  function update(v: Partial<Entry>) {
    set((e) => (e ? { ...e, ...v } : null));
  }
  function add() {
    reset();
    start(true);
    set({
      kind,
      slug: "",
      title: "",
      keyword: "",
      body: "",
      image: "",
      related: "",
      rank: rows.length,
      published: false,
      revision: 0,
    });
  }
  function save() {
    void run(async () => {
      if (member) await submit({ action: "customer", member });
      if (entry) await submit({ action: "publish", entry, create: creating });
      edit(null);
      set(null);
      await refresh();
      tell("Changes saved.");
    });
  }
  function createCustomer() {
    reset();
    setCustomerDraft({ name: "", email: "", username: "", password: "" });
    setAddingCustomer(true);
  }
  function saveCustomer() {
    void run(async () => {
      await submit({
        action: "customerCreate",
        customer: customerDraft,
      });
      setAddingCustomer(false);
      setCustomerDraft({ name: "", email: "", username: "", password: "" });
      await refresh();
      tell("Customer account created.");
    });
  }
  function removeCustomer() {
    if (!member) return;
    void run(async () => {
      await submit({
        action: "customerDelete",
        member: { id: member.id, revision: member.revision },
      });
      edit(null);
      setConfirmDelete(false);
      await refresh();
      tell("Customer account deleted. Order records were preserved.");
    });
  }
  const picker = (
    <label className="uploader">
      <Upload />
      Upload image
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file)
            void run(async () => {
              if (file.size > 4000000)
                throw Error("Choose an image under 4 MB.");
              const image = await upload(file);
              if (entry) update({ image });
              await refresh();
              tell("Image uploaded.");
            });
        }}
      />
    </label>
  );
  return (
    <>
      <div className="head">
        <h1>{tab}</h1>
        {images ? (
          picker
        ) : customers ? (
          <button className="primary" disabled={busy} onClick={createCustomer}>
            <Plus /> Add customer
          </button>
        ) : kind !== "landing" ? (
          <button className="primary" onClick={add}>
            <Plus /> Add {label}
          </button>
        ) : null}
      </div>
      {!member && !entry && !addingCustomer && msg}
      {images ? (
        <>
          <p>
            Upload public product and blog photos. Choose them in the product or
            post editor. Up to 4 MB per file.
          </p>
          <div className="assets large">
            {data.media.map((src, i) => (
              <a href={src} target="_blank" rel="noopener" key={src}>
                <img src={src} alt={"Upload " + (data.media.length - i)} />
                <small>
                  {
                    data.products.filter(
                      (p) =>
                        p.gallery.includes(src) ||
                        p.tones?.some((t) => t.gallery.includes(src)),
                    ).length
                  }{" "}
                  products ·{" "}
                  {data.entries.filter((e) => e.image === src).length} posts
                </small>
              </a>
            ))}
          </div>
          {!data.media.length && (
            <p className="none">Your uploaded photos will appear here.</p>
          )}
        </>
      ) : (
        <>
          {customers && (
            <p>
              Customer accounts have shopping access only. Saving access changes
              signs the customer out on all devices. Deleting an account removes
              its login data but keeps order records.
            </p>
          )}
          {kind === "category" && !customers && (
            <p>
              Unpublishing a category hides its products from the storefront.
              Lower display numbers appear first.
            </p>
          )}
          <div className="records">
            <div className="filtersA">
              <label>
                <Search />
                <input
                  value={query}
                  placeholder={"Search " + tab.toLowerCase()}
                  aria-label={"Search " + tab}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>{customers ? "Customer" : "Title"}</th>
                    <th>{customers ? "Joined" : "Topic"}</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {customers
                    ? users.map((u) => (
                        <tr
                          key={u.id}
                          onClick={() => {
                            reset();
                            edit(u);
                          }}
                        >
                          <td>
                            <button>{u.name}</button>
                            <small>{u.email}</small>
                            {u.username && <small>@{u.username}</small>}
                          </td>
                          <td data-label="Joined">
                            {new Date(u.createdAt).toLocaleDateString("en-US")}
                          </td>
                          <td data-label="Access">
                            <span className="tag">
                              {u.disabled ? "Suspended" : "Active"}
                            </span>
                          </td>
                          <td>
                            <ChevronRight />
                          </td>
                        </tr>
                      ))
                    : rows.map((e) => (
                        <tr
                          key={e.slug}
                          onClick={() => {
                            reset();
                            start(false);
                            set(e);
                          }}
                        >
                          <td>
                            <button>{e.title}</button>
                            <small>{e.slug}</small>
                          </td>
                          <td data-label="Topic">{e.keyword || "—"}</td>
                          <td data-label="Status">
                            <span className="tag">
                              {e.published ? "Published" : "Draft"}
                            </span>
                          </td>
                          <td>
                            <ChevronRight />
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {!(customers ? users : rows).length && (
              <p className="none">
                {customers && !data.users.length
                  ? "No customer signups yet."
                  : "No records to show."}
              </p>
            )}
          </div>
        </>
      )}
      {member && changingPassword && (
        <Dialog close={close} title="Update customer password">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const fields = new FormData(event.currentTarget);
              void run(async () => {
                await submit({
                  action: "customerPassword",
                  id: member.id,
                  revision: member.revision,
                  current: fields.get("current"),
                  password: fields.get("password"),
                });
                edit({ ...member, revision: member.revision + 1 });
                setChangingPassword(false);
                await refresh();
                tell("Password updated. The customer was signed out on all devices. No email was sent.");
              });
            }}
          >
            <fieldset disabled={busy}>
              <p>
                Set a new password for <strong>{member.email}</strong> without sending email.
                This signs the customer out on all devices and invalidates pending reset and verification links.
              </p>
              <label>
                Your admin password
                <input type="password" name="current" autoComplete="current-password" required />
              </label>
              <label>
                New customer password
                <input type="password" name="password" autoComplete="new-password" required {...newPasswordProps} />
                <small>{passwordMessage}</small>
              </label>
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" disabled={busy} onClick={() => {
                reset();
                setChangingPassword(false);
              }}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>Update password</button>
            </div>
          </form>
        </Dialog>
      )}
      {member && !changingPassword && (
        <Dialog close={close} title="Manage customer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Customer name
                <input
                  value={member.name}
                  required
                  minLength={2}
                  maxLength={70}
                  onChange={(e) => edit({ ...member, name: e.target.value })}
                />
              </label>
              <p>{member.email}</p>
              {member.username && <p>@{member.username}</p>}
              <button
                type="button"
                onClick={() => {
                  reset();
                  setConfirmDelete(false);
                  setChangingPassword(true);
                }}
              >
                Update password
              </button>
              <button
                type="button"
                disabled={member.disabled || data.users.find(u => u.id === member.id)?.disabled}
                onClick={() => run(async () => {
                  await submit({ action: "desk", op: "reset", id: member.id });
                  tell("Password reset link sent to " + member.email + ".");
                })}
              >
                Send password reset
              </button>
              {data.overview.buyers
                .filter((b) => String(b._id) === member.id)
                .map((b) => (
                  <strong key={String(b._id)}>
                    {b.count} purchases · ${(b.spent / 100).toFixed(2)} net
                  </strong>
                ))}
              {data.orders
                .filter((o) => o.customerId === member.id)
                .map((o) => (
                  <p key={o.id}>
                    {o.code} · {o.fulfillment} ·{" "}
                    {new Date(o.createdAt).toLocaleDateString()}
                  </p>
                ))}
              <label>
                Store access
                <select
                  value={member.disabled ? "off" : "on"}
                  onChange={(e) =>
                    edit({ ...member, disabled: e.target.value === "off" })
                  }
                >
                  <option value="on">Active</option>
                  <option value="off">Suspended</option>
                </select>
              </label>
              <p>
                Save to revoke all sessions. Suspended customers cannot sign in
                until restored.
              </p>
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Save changes
              </button>
            </div>
            {confirmDelete ? (
              <div role="alertdialog" aria-label="Confirm customer deletion">
                <p>
                  Delete {member.email}? The account and sign-in details will be
                  removed. Order records will be kept without this account link.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(false)}
                >
                  Keep account
                </button>{" "}
                <button type="button" disabled={busy} onClick={removeCustomer}>
                  Confirm delete
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                Delete account
              </button>
            )}
          </form>
        </Dialog>
      )}
      {addingCustomer && (
        <Dialog close={close} title="Add customer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveCustomer();
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Customer name
                <input
                  value={customerDraft.name}
                  required
                  minLength={2}
                  maxLength={70}
                  onChange={(e) =>
                    setCustomerDraft({
                      ...customerDraft,
                      name: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  value={customerDraft.email}
                  required
                  maxLength={254}
                  onChange={(e) =>
                    setCustomerDraft({
                      ...customerDraft,
                      email: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Initial password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={customerDraft.password}
                  required
                  {...newPasswordProps}
                  onChange={(e) =>
                    setCustomerDraft({
                      ...customerDraft,
                      password: e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Username (optional)
                <input
                  value={customerDraft.username}
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,31}"
                  onChange={(e) =>
                    setCustomerDraft({
                      ...customerDraft,
                      username: e.target.value,
                    })
                  }
                />
              </label>
              <small>
                {passwordMessage} Share it with the customer securely.
              </small>
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" disabled={busy} onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Create account
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {entry && (
        <Dialog close={close} title={(creating ? "Add " : "Edit ") + label}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <fieldset disabled={busy}>
              <label>
                {kind === "faq" ? "Question" : "Title"}
                <input
                  value={entry.title}
                  required
                  minLength={2}
                  maxLength={kind === "category" ? 36 : 70}
                  onChange={(e) =>
                    update({
                      title: e.target.value,
                      ...(creating
                        ? {
                            slug: e.target.value
                              .toLowerCase()
                              .replace(/[’']/g, "")
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, ""),
                          }
                        : {}),
                    })
                  }
                />
              </label>
              <label>
                {kind === "faq" ? "Identifier" : "URL slug"}
                <input
                  value={entry.slug}
                  disabled={!creating}
                  required
                  maxLength={90}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  onChange={(e) => update({ slug: e.target.value })}
                />
              </label>
              <label>
                {kind === "faq"
                  ? "Answer"
                  : kind === "blog"
                    ? "Article"
                    : "Collection introduction"}
                <textarea
                  required
                  rows={kind === "blog" ? 10 : 5}
                  minLength={3}
                  maxLength={16000}
                  value={entry.body}
                  onChange={(e) => update({ body: e.target.value })}
                />
              </label>
              <label>
                Target keyword · internal
                <input
                  value={entry.keyword}
                  maxLength={100}
                  onChange={(e) => update({ keyword: e.target.value })}
                />
              </label>
              {kind !== "category" && kind !== "landing" && (
                <label>
                  Related collection
                  <select
                    value={entry.related}
                    onChange={(e) => update({ related: e.target.value })}
                  >
                    <option value="">None</option>
                    {data.entries
                      .filter((e) => e.kind === "category" && e.published)
                      .map((e) => (
                        <option value={e.slug} key={e.slug}>
                          {e.title}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {kind === "blog" && (
                <div>
                  {entry.image && (
                    <div className="prod">
                      <img src={entry.image} alt="Current cover" />
                      <button
                        type="button"
                        onClick={() => update({ image: "" })}
                      >
                        Remove cover
                      </button>
                    </div>
                  )}
                  {picker}
                  <div className="assets">
                    {data.media.map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => update({ image: src })}
                      >
                        <img src={src} alt="Select cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="pair">
                <label>
                  Display order
                  <input
                    type="number"
                    min={0}
                    max={999}
                    required
                    value={entry.rank}
                    onChange={(e) => update({ rank: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Status
                  <select
                    value={entry.published ? "on" : "off"}
                    onChange={(e) =>
                      update({ published: e.target.value === "on" })
                    }
                  >
                    <option value="off">Draft</option>
                    <option value="on">Published</option>
                  </select>
                </label>
              </div>
            </fieldset>
            {msg}
            <div className="save">
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={busy}>
                Save {label}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
