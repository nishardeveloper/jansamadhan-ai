import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui";
import * as api from "../api/endpoints";
import type { NotificationItem } from "../api/endpoints";

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 40 40" fill="none">
        <rect x="1" y="1" width="38" height="38" rx="12" fill="currentColor" />
        <path d="M10 27V13h3.2l6.8 8.2V13h3.1v14h-3l-7-8.4V27H10Z" fill="white" />
        <path d="M26 13h4v4h-4z" fill="#F4A340" />
        <path d="M26 19h4v8h-4z" fill="#55A878" />
      </svg>
    </span>
  );
}

function NavItem({ to, children, icon, onNavigate }: { to: string; children: React.ReactNode; icon: string; onNavigate?: () => void }) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      onClick={onNavigate}
      className={({ isActive }) => `sidebar-link ${isActive ? "sidebar-link-active" : ""}`}
    >
      <span className="sidebar-link-icon" aria-hidden="true">{icon}</span>
      <span>{children}</span>
      {to === "/submit" && <span className="sidebar-link-dot" />}
    </NavLink>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [toast, setToast] = useState<NotificationItem | null>(null);
  const unread = notifications.filter(item => !item.is_read).length;
  useEffect(() => {
    if (!user) { setNotifications([]); return; }
    let alive = true;
    const load = async () => {
      try {
        const items = await api.listNotifications();
        if (!alive) return;
        const seenKey = "jansamadhan-notice-seen-" + user.id;
        let seen: string[] = [];
        try { seen = JSON.parse(sessionStorage.getItem(seenKey) || "[]"); } catch {}
        const fresh = items.find(item => !item.is_read && !seen.includes(item.id));
        if (fresh) {
          seen.push(fresh.id);
          try { sessionStorage.setItem(seenKey, JSON.stringify(seen.slice(-250))); } catch {}
          setToast(fresh);
          window.setTimeout(() => setToast(current => current?.id === fresh.id ? null : current), 5000);
          if ("Notification" in window && Notification.permission === "granted") { try { new Notification(fresh.title, { body: fresh.body }); } catch {} }
        }
        setNotifications(items);
      } catch {}
    };
    void load();
    const timer = window.setInterval(load, 4000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [user?.id]);
  async function openNotifications() {
    setNoticeOpen(value => !value);
    if ("Notification" in window && Notification.permission === "default") { try { await Notification.requestPermission(); } catch {} }
  }
  async function readNotification(item: NotificationItem) {
    if (!item.is_read) {
      try { await api.markNotificationRead(item.id); setNotifications(items => items.map(n => n.id === item.id ? {...n, is_read:true} : n)); } catch {}
    }
    const seenKey = "jansamadhan-notice-seen-" + (user?.id || "guest");
    try { const seen: string[] = JSON.parse(sessionStorage.getItem(seenKey) || "[]"); if (!seen.includes(item.id)) seen.push(item.id); sessionStorage.setItem(seenKey, JSON.stringify(seen.slice(-250))); } catch {}
    setToast(current => current?.id === item.id ? null : current);
    if (/message/i.test(item.title)) navigate("/messages");
    else if (/follow/i.test(item.title)) navigate("/community");
    setNoticeOpen(false);
  }

  async function handleLogout() {
    await logout();
    setMobileOpen(false);
    navigate("/");
  }

  const pageNames: Record<string, string> = {
    "/": "Welcome",
    "/login": "Sign in",
    "/register": "Create account",
    "/forgot-password": "Reset password",
    "/dashboard": "My dashboard",
    "/submit": "Report an issue",
    "/admin": "Administration",
    "/admin/analytics": "Analytics",
    "/admin/users": "Users & login activity",
    "/community": "Community",
    "/messages": "Messages",
    "/calendar": "Government calendar",
    "/privacy": "Privacy & terms",
  };
  const pageTitle = pageNames[location.pathname] || (location.pathname.startsWith("/grievances/") ? "Complaint details" : "JanSamadhan");

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="primary-sidebar" className={`app-sidebar ${mobileOpen ? "app-sidebar-open" : ""}`}>
        <Link to="/" className="brand-lockup" onClick={() => setMobileOpen(false)}>
          <BrandMark />
          <span className="brand-copy">
            <strong>JanSamadhan</strong>
            <small>CITIZEN SERVICES</small>
          </span>
        </Link>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {!user && (
            <>
              <NavItem to="/" icon="⌂" onNavigate={() => setMobileOpen(false)}>Home</NavItem>
              <NavItem to="/calendar" icon="▦" onNavigate={() => setMobileOpen(false)}>Sarkari calendar</NavItem>
            </>
          )}
          {user?.role === "citizen" && (
            <>
              <NavItem to="/dashboard" icon="▦" onNavigate={() => setMobileOpen(false)}>Overview</NavItem>
              <NavItem to="/calendar" icon="▦" onNavigate={() => setMobileOpen(false)}>Sarkari calendar</NavItem>
              <NavItem to="/submit" icon="＋" onNavigate={() => setMobileOpen(false)}>Report an issue</NavItem>
              <NavItem to="/dashboard" icon="▤" onNavigate={() => setMobileOpen(false)}>My complaints</NavItem>
              <NavItem to="/community" icon="◎" onNavigate={() => setMobileOpen(false)}>Community</NavItem>
              <NavItem to="/messages" icon="✉" onNavigate={() => setMobileOpen(false)}>Messages</NavItem>
            </>
          )}
          {user?.role === "admin" && (
            <>
              <NavItem to="/admin" icon="▦" onNavigate={() => setMobileOpen(false)}>Admin Console</NavItem>
              <NavItem to="/calendar" icon="▦" onNavigate={() => setMobileOpen(false)}>Sarkari calendar</NavItem>
              <NavItem to="/admin/analytics" icon="◫" onNavigate={() => setMobileOpen(false)}>Analytics</NavItem>
              <NavItem to="/admin/users" icon="♙" onNavigate={() => setMobileOpen(false)}>Users &amp; logins</NavItem>
              <NavItem to="/community" icon="◎" onNavigate={() => setMobileOpen(false)}>Community</NavItem>
              <NavItem to="/messages" icon="✉" onNavigate={() => setMobileOpen(false)}>Messages</NavItem>
            </>
          )}
          {!user && (
            <>
              <NavItem to="/login" icon="↗" onNavigate={() => setMobileOpen(false)}>Sign in</NavItem>
              <NavItem to="/register" icon="＋" onNavigate={() => setMobileOpen(false)}>Create account</NavItem>
            </>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help-card">
            <span className="help-card-icon">✦</span>
            <strong>Need a hand?</strong>
            <p>Learn how to report and track a civic issue.</p>
            <Link to={user?.role === "citizen" ? "/submit" : "/register"} onClick={() => setMobileOpen(false)}>
              Get started <span>→</span>
            </Link>
          </div>
          <div className="sidebar-footnote">
            <span className="live-dot" /> DEMO ENVIRONMENT
          </div>
        </div>
      </aside>

      <div className="app-main-column">
        <header className="app-header">
          <div className="header-left">
            <button className="mobile-menu-button" aria-label={mobileOpen ? "Close navigation" : "Open navigation"} aria-expanded={mobileOpen} aria-controls="primary-sidebar" onClick={() => setMobileOpen((open) => !open)}>
              <span /><span /><span />
            </button>
            <div className="header-heading">
              <span className="header-eyebrow">JAN SAMADHAN / INDIA</span>
              <h1>{pageTitle}</h1>
            </div>
          </div>
          <div className="header-actions">
            <span className="header-trust"><span className="live-dot" /> Public service demo</span>
            {user ? (
              <div className="account-area">
                <div className="notification-wrap">
                  <button className={unread ? "notification-bell has-unread" : "notification-bell"} onClick={() => void openNotifications()} aria-label="Notifications" aria-expanded={noticeOpen}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>{unread > 0 && <i>{unread > 99 ? "99+" : unread}</i>}
                  </button>
                  {noticeOpen && <div className="notification-popover">
                    <div className="notification-popover-head"><div><strong>Notifications</strong><small>Account activity and updates</small></div><small className="notification-unread-label">{unread} unread</small></div>
                    {notifications.length === 0 ? <p className="notification-empty">You are all caught up.</p> : notifications.slice(0,12).map(item =>
                      <button key={item.id} className={item.is_read ? "notification-item" : "notification-item unread"} onClick={() => void readNotification(item)}>
                        <b>{item.title}</b><span>{item.body}</span><small>{new Date(item.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small>
                      </button>) }
                  </div>}
                </div>
                <span className="avatar-circle">{(user.email || "U").slice(0, 1).toUpperCase()}</span>
                {user.role === "admin" && <Link to="/admin" className="header-admin-link">Admin Console ↗</Link>}
                <span className="account-email">{user.email}</span>
                <Button variant="ghost" onClick={handleLogout} className="header-logout">Log out</Button>
              </div>
            ) : (
              <Button variant="primary" onClick={() => navigate("/register")} className="header-cta">Get started <span>→</span></Button>
            )}
          </div>
        </header>

        {toast && user && <button className="notification-toast" onClick={() => void readNotification(toast)}><b>{toast.title}</b><span>{toast.body}</span></button>}
        <main className="app-content">
          <div className="content-frame">
            <Outlet />
          </div>
        </main>

        <footer className="app-footer">
          <div className="footer-brand"><BrandMark /><span>JanSamadhan</span></div>
          <p>A civic grievance demonstration platform. Not affiliated with any government body.</p>
          <div className="footer-creator">
            <span className="creator-label">CREATED BY</span>
            <strong>Md Nishar Alam</strong>
            <a href="mailto:nisharala514@gmail.com">nisharala514@gmail.com <span>↗</span></a>
          </div>
          <Link to="/privacy">Privacy &amp; Terms <span>↗</span></Link>
          <span className="footer-year">© {new Date().getFullYear()}</span>
        </footer>
      </div>
    </div>
  );
}
