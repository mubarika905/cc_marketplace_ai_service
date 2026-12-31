"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Users } from "lucide-react";
import { newPasswordProps } from "@/lib/password-input";
import { passwordMessage } from "@/lib/password.mjs";
import { Dialog } from "./dashboard";

type Admin = { id: string; username: string; email?: string; self: boolean; disabled: boolean };

const actions = {
  adminCreate: "Create admin",
  adminPassword: "Update password",
  adminEdit: "Save changes",
  adminSuspend: "Suspend admin",
  adminReactivate: "Reactivate admin",
  adminDelete: "Delete admin",
};
type Action = keyof typeof actions;

type Props = {
  api: <T>(input: Record<string, unknown>) => Promise<T>;
  onSignOut: (message: string) => void;
  refreshKey: import("@/lib/admin/model").Data;
  onCustomers: () => void;
};

export function AdminUsers({ api, onSignOut, refreshKey, onCustomers }: Props) {
  const [admins, setAdmins] = useState<Admin[]>();
  const [target, setTarget] = useState<Admin | "create" | null>(null);
  const [action, setAction] = useState<Action>("adminCreate");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    api<Admin[]>({ action: "adminList" })
      .then(rows => { if (active) setAdmins(rows.sort((a, b) => Number(b.self) - Number(a.self))); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [revision, refreshKey]);

  function open(next: typeof target, operation: Action = "adminCreate") {
    if (busy) return;
    setError("");
    setNotice("");
    setAction(operation);
    setTarget(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target || busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await api<{ self: boolean }>({
        ...fields,
        action,
        ...(target === "create" ? {} : { id: target.id, expectedUsername: target.username }),
      });
      if (result.self) {
        return onSignOut(action === "adminEdit"
          ? "Profile updated. Sign in with your updated username or email and existing password."
          : "Password updated. Sign in with your new password.");
      }
      setTarget(null);
      if (target === "create") {
        setNotice("Admin account created.");
        setRevision(n => n + 1);
      } else if (action !== "adminPassword") {
        const notices: Partial<Record<Action, string>> = {
          adminEdit: "Admin details updated.",
          adminSuspend: target.username + " suspended and signed out.",
          adminReactivate: target.username + " reactivated.",
          adminDelete: target.username + " deleted.",
        };
        setNotice(notices[action] || "");
        setRevision(n => n + 1);
      } else {
        setNotice("Password updated. " + target.username + " was signed out on all devices.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="head">
        <h1>Admin users</h1>
        <button className="primary" onClick={() => open("create")} disabled={!admins}>
          <Plus /> Add admin
        </button>
      </div>
      <div className="adminSummary">
        <p>Signed in as <strong>@{refreshKey.adminUsername}</strong>. All admins have full store access.</p>
        <button onClick={onCustomers}>
          <Users /> Manage customers ({refreshKey.users.length})
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {!target && error && <p role="alert">{error}</p>}
      {!admins && !error && <p>Loading admin users...</p>}
      {admins && (
        <div className="records adminUsers">
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Username</th><th>Email</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {admins.map(admin => (
                  <tr key={admin.id}>
                    <td>{admin.username}{admin.self && <small>Signed in</small>}</td>
                    <td data-label="Email">{admin.email || "No email"}</td>
                    <td data-label="Status">
                      <span className={admin.disabled ? "tag suspended" : "tag"}>
                        {admin.disabled ? "Suspended" : "Active"}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <div className="adminActions">
                        {!admin.disabled && (
                          <button onClick={() => open(admin, "adminPassword")}>Update password</button>
                        )}
                        <button onClick={() => open(admin, "adminEdit")}>Edit</button>
                        {!admin.self && (
                          <>
                            {admin.disabled ? (
                              <button onClick={() => open(admin, "adminReactivate")}>Reactivate</button>
                            ) : (
                              <button onClick={() => open(admin, "adminSuspend")}>Suspend</button>
                            )}
                            <button className="removeAdmin" onClick={() => open(admin, "adminDelete")}>Delete</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {target && (
        <Dialog title={target === "create" ? "Add admin" : action === "adminEdit" ? "Edit admin" : actions[action]} close={() => open(null)}>
          <form onSubmit={save}>
            <fieldset disabled={busy}>
              {target !== "create" && (
                <p>
                  <strong>@{target.username}</strong>
                  {action === "adminPassword" && (target.self
                    ? " — Updating your password signs you out on all devices."
                    : " — Updating this password signs the admin out on all devices.")}
                  {action === "adminEdit" && (target.self
                    ? " — Saving changes signs you out on all devices. Your password stays the same."
                    : " — Saving changes signs this admin out on all devices.")}
                  {action === "adminSuspend" && " — This admin will be signed out and unable to sign in until reactivated."}
                  {action === "adminReactivate" && " — This admin will regain full store access with their existing password."}
                  {action === "adminDelete" && " — This permanently deletes the admin account and ends all its sessions."}
                </p>
              )}
              {(target === "create" || action === "adminEdit") && (
                <>
                  <label>
                    Username
                    <input name="username" defaultValue={target === "create" ? "" : target.username} autoComplete="off" required minLength={3} maxLength={32}
                      pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}" />
                    <small>Start with a letter or number. Use 3 to 32 letters, numbers, dots, underscores or hyphens.</small>
                  </label>
                  <label>
                    Email (optional)
                    <input name="email" defaultValue={target === "create" ? "" : target.email} type="email" autoComplete="off" maxLength={254} />
                  </label>
                </>
              )}
              {target !== "create" && action === "adminDelete" && (
                <label>
                  Type {target.username} to confirm deletion
                  <input name="confirm" autoComplete="off" required />
                </label>
              )}
              <label>
                Your current password
                <input type="password" name="current" autoComplete="current-password" required />
              </label>
              {(action === "adminCreate" || action === "adminPassword") && (
                <label>
                  {target === "create" ? "Initial password" : "New password"}
                  <input type="password" name="password" autoComplete="new-password" required {...newPasswordProps} />
                  <small>{passwordMessage}</small>
                </label>
              )}
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <div className="save">
              <button type="button" disabled={busy} onClick={() => open(null)}>Cancel</button>
              <button className={action === "adminDelete" ? "primary removeAdmin" : "primary"} disabled={busy}>
                {actions[action]}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
