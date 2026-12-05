import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui";

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `rounded-md px-3 py-2 text-sm font-medium transition ${isActive ? "bg-ink text-white" : "text-ink hover:bg-ink/5"}`
      }
    >
      {children}
    </NavLink>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="border-b border-slate-200 bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="font-display text-lg font-semibold text-ink">JanSamadhan</span>
            <span className="rounded bg-marigold/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-marigold">AI</span>
          </Link>
          <nav className="flex items-center gap-1">
            {user?.role === "citizen" && (
              <>
                <NavItem to="/dashboard">My complaints</NavItem>
                <NavItem to="/submit">Report an issue</NavItem>
              </>
            )}
            {user?.role === "admin" && (
              <>
                <NavItem to="/admin">Admin dashboard</NavItem>
                <NavItem to="/admin/analytics">Analytics</NavItem>
              </>
            )}
            {user ? (
              <Button variant="ghost" onClick={handleLogout} className="ml-2">
                Log out
              </Button>
            ) : (
              <>
                <NavItem to="/login">Log in</NavItem>
                <Button variant="primary" className="ml-2" onClick={() => navigate("/register")}>
                  Get started
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-surface px-4 py-6 text-center text-xs text-slatewick">
        JanSamadhan AI — a demo civic grievance platform. Not affiliated with any government body.{" "}
        <Link to="/privacy" className="underline">Privacy &amp; Terms</Link>
      </footer>
    </div>
  );
}
