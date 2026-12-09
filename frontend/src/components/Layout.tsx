import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui";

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
    "/privacy": "Privacy & terms",
  };
  const pageTitle = pageNames[location.pathname] || (location.pathname.startsWith("/grievances/") ? "Complaint details" : "JanSamadhan AI");

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="primary-sidebar" className={`app-sidebar ${mobileOpen ? "app-sidebar-open" : ""}`}>
        <Link to="/" className="brand-lockup" onClick={() => setMobileOpen(false)}>
          <BrandMark />
          <span className="brand-copy">
            <strong>JanSamadhan</strong>
            <small>AI · CITIZEN SERVICES</small>
          </span>
        </Link>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {!user && <NavItem to="/" icon="⌂" onNavigate={() => setMobileOpen(false)}>Home</NavItem>}
          {user?.role === "citizen" && (
            <>
              <NavItem to="/dashboard" icon="▦" onNavigate={() => setMobileOpen(false)}>Overview</NavItem>
              <NavItem to="/submit" icon="＋" onNavigate={() => setMobileOpen(false)}>Report an issue</NavItem>
              <NavItem to="/dashboard" icon="▤" onNavigate={() => setMobileOpen(false)}>My complaints</NavItem>
              <NavItem to="/community" icon="◎" onNavigate={() => setMobileOpen(false)}>Community</NavItem>
              <NavItem to="/messages" icon="✉" onNavigate={() => setMobileOpen(false)}>Messages</NavItem>
            </>
          )}
          {user?.role === "admin" && (
            <>
              <NavItem to="/admin" icon="▦" onNavigate={() => setMobileOpen(false)}>Admin overview</NavItem>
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
                <span className="avatar-circle">{(user.email || "U").slice(0, 1).toUpperCase()}</span>
                <span className="account-email">{user.email}</span>
                <Button variant="ghost" onClick={handleLogout} className="header-logout">Log out</Button>
              </div>
            ) : (
              <Button variant="primary" onClick={() => navigate("/register")} className="header-cta">Get started <span>→</span></Button>
            )}
          </div>
        </header>

        <main className="app-content">
          <div className="content-frame">
            <Outlet />
          </div>
        </main>

        <footer className="app-footer">
          <div className="footer-brand"><BrandMark /><span>JanSamadhan AI</span></div>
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
