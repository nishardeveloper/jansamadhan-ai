import { useEffect, useState } from "react";
import * as api from "../api/endpoints";
import type { AdminLoginRecord, AdminUserRecord } from "../api/endpoints";
import { Button, ErrorState, Spinner, TextField } from "../components/ui";

function date(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never";
}

export function AdminUsers() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [logins, setLogins] = useState<AdminLoginRecord[]>([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"users" | "logins">("users");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError(null);
    try {
      const [u, l] = await Promise.all([api.adminListUsers(search), api.adminLoginHistory()]);
      setUsers(u.items); setLogins(l.items);
    } catch {
      setError("Admin audit data could not be loaded. Check your admin session and try again.");
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function toggle(user: AdminUserRecord) {
    setBusyId(user.id);
    try { await api.adminSetUserActive(user.id, !user.is_active); await load(); }
    catch { setError("Account status could not be changed."); }
    finally { setBusyId(null); }
  }

  return <section className="admin-audit-page">
    <div className="admin-audit-heading">
      <div><span className="section-kicker">SECURITY &amp; ACCESS</span><h2>People &amp; login activity</h2><p>Review registered accounts and successful sign-in records.</p></div>
      <Button variant="ghost" onClick={load}>↻ Refresh</Button>
    </div>
    <div className="admin-audit-tabs">
      <button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>Registered users <b>{users.length}</b></button>
      <button className={tab === "logins" ? "active" : ""} onClick={() => setTab("logins")}>Login activity <b>{logins.length}</b></button>
    </div>
    {tab === "users" && <div className="admin-audit-toolbar">
      <TextField placeholder="Search name or email…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && load()} />
      <Button variant="primary" onClick={load}>Search</Button>
    </div>}
    {loading ? <Spinner /> : error ? <ErrorState message={error} onRetry={load} /> : tab === "users" ? (
      <div className="admin-audit-table-wrap"><table className="admin-audit-table"><thead><tr><th>Account</th><th>Role</th><th>Joined</th><th>Last login</th><th>Logins</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>{users.map(user => <tr key={user.id}><td><strong>{user.full_name}</strong><small>{user.email}</small></td><td>{user.role}</td><td>{date(user.created_at)}</td><td>{date(user.last_login)}</td><td>{user.login_count}</td><td><span className={user.is_active ? "audit-status active" : "audit-status inactive"}>{user.is_active ? "Active" : "Disabled"}</span></td><td><Button variant="ghost" disabled={busyId === user.id} onClick={() => toggle(user)}>{user.is_active ? "Disable" : "Enable"}</Button></td></tr>)}</tbody>
      </table>{users.length === 0 && <p className="admin-audit-empty">No accounts found.</p>}</div>
    ) : (
      <div className="admin-audit-table-wrap"><table className="admin-audit-table"><thead><tr><th>User</th><th>Successful login</th><th>IP address</th><th>Device / browser</th></tr></thead>
        <tbody>{logins.map(entry => <tr key={entry.id}><td><strong>{entry.full_name || "Unknown account"}</strong><small>{entry.email || entry.user_id}</small></td><td>{date(entry.created_at)}</td><td>{entry.ip_address || "Not available"}</td><td>{entry.user_agent || "Not available"}</td></tr>)}</tbody>
      </table>{logins.length === 0 && <p className="admin-audit-empty">No successful logins recorded yet.</p>}</div>
    )}
    <p className="admin-audit-note">Login history records successful sign-ins from the time this audit feature is deployed. It cannot show earlier logins. IP and device details may be incomplete when a proxy hides them.</p>
  </section>;
}
