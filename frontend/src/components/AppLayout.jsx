/**
 * AppLayout
 * Shared shell for every page after login: a collapsible sidebar on desktop and a
 * slide-in drawer on mobile. With `allowGuest` it also serves public pages
 * (visitors who are not signed in get a simple top bar).
 */
import { useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import useUnreadTotal from "../hooks/useUnreadTotal";

const COLLAPSE_KEY = "llc_sidebar_collapsed";

const ANIMATIONS = `
@keyframes llc-fade-up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.llc-fade-up { animation: llc-fade-up .35s ease-out both; }
@media (prefers-reduced-motion: reduce) { .llc-fade-up { animation: none; } }
`;

const ICONS = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  lawyers: (
    <>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  messages: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  settings: (
    <>
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </>
  ),
  chevron: <polyline points="15 18 9 12 15 6" />,
  menu: (
    <>
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </>
  ),
  close: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
};

function Icon({ name, className = "w-5 h-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

const DASHBOARD = { CLIENT: "/dashboard", LAWYER: "/lawyer/dashboard", ADMIN: "/admin/dashboard" };
const ROLE_LABEL = { CLIENT: "Client", LAWYER: "Lawyer", ADMIN: "Administrator" };

const MENU = {
  CLIENT: [
    { to: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { to: "/lawyers", label: "Browse Lawyers", icon: "lawyers" },
    { to: "/messages", label: "Messages", icon: "messages", badge: true },
    { to: "/settings", label: "Settings", icon: "settings" },
  ],
  LAWYER: [
    { to: "/lawyer/dashboard", label: "Dashboard", icon: "dashboard" },
    { to: "/messages", label: "Messages", icon: "messages", badge: true },
    { to: "/settings", label: "Settings", icon: "settings" },
  ],
  ADMIN: [
    { to: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
    { to: "/settings", label: "Settings", icon: "settings" },
  ],
};

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
}

function displayName(user) {
  const full = `${user.first_name || ""} ${user.last_name || ""}`.trim();
  return full || user.username || "User";
}

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/* ---------- sidebar content (shared by desktop sidebar and mobile drawer) ---------- */

function SidebarBody({ user, items, unread, collapsed, onNavigate, onLogout, onClose }) {
  const navigate = useNavigate();
  const name = displayName(user);
  const home = DASHBOARD[user.role] || "/";

  return (
    <>
      <div
        className={`flex h-16 shrink-0 items-center border-b border-white/10 px-4 ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            navigate(home);
            if (onNavigate) onNavigate();
          }}
          className="flex min-w-0 items-center"
          aria-label="Go to dashboard"
        >
          <span className="shrink-0 text-2xl">⚖️</span>
          <span
            className={`overflow-hidden whitespace-nowrap text-lg font-bold text-[#D4AF37] transition-all duration-300 ${
              collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[180px] opacity-100"
            }`}
          >
            Legal Law Connect
          </span>
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-2 text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="close" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-all duration-200 ${
                collapsed ? "justify-center px-0" : "px-3"
              } ${
                isActive
                  ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                  : "text-white/60 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute -left-3 top-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-[#D4AF37] transition-all duration-300 ${
                    isActive ? "h-6 opacity-100" : "h-0 opacity-0"
                  }`}
                />
                <span className="relative shrink-0 transition-transform duration-200 group-hover:scale-110">
                  <Icon name={item.icon} />
                  {item.badge && unread > 0 && collapsed && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D4AF37] px-1 text-[10px] font-bold text-[#0A2540]">
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </span>
                <span
                  className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                    collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100"
                  }`}
                >
                  {item.label}
                </span>
                {item.badge && unread > 0 && !collapsed && (
                  <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D4AF37] px-1.5 text-[10px] font-bold text-[#0A2540]">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
                {collapsed && (
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-md border border-white/10 bg-[#0d2f52] px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                  >
                    {item.label}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-white/10 p-3">
        <div
          className={`flex items-center rounded-xl bg-white/5 ${
            collapsed ? "justify-center p-2" : "gap-3 p-2.5"
          }`}
        >
          <div
            title={collapsed ? name : undefined}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/20 text-xs font-bold text-[#D4AF37]"
          >
            {initials(name)}
          </div>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-300 ${
              collapsed ? "max-w-0 opacity-0" : "max-w-[160px] opacity-100"
            }`}
          >
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="text-[11px] text-white/40">{ROLE_LABEL[user.role] || user.role}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className={`group flex w-full items-center rounded-xl py-2.5 text-sm text-white/60 transition-all duration-200 hover:bg-red-500/10 hover:text-red-300 ${
            collapsed ? "justify-center" : "px-3"
          }`}
        >
          <Icon
            name="logout"
            className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
          />
          <span
            className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
              collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100"
            }`}
          >
            Log out
          </span>
        </button>
      </div>
    </>
  );
}

/* ---------- layout ---------- */

function AppLayout({ allowGuest = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const unread = useUnreadTotal();

  const [user, setUser] = useState(readUser);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const signedIn = Boolean(localStorage.getItem("access_token"));
  const items = MENU[user.role] || MENU.CLIENT;

  // Re-read the user and close the drawer whenever the page changes
  useEffect(() => {
    setUser(readUser());
    setDrawerOpen(false);
  }, [location.pathname]);

  // Escape closes the drawer
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
    navigate("/login");
  }

  if (!signedIn && !allowGuest) return <Navigate to="/login" replace />;

  // Pages like Messages need the full height, so the key keeps them mounted
  // while only the part after the first path segment changes (e.g. /messages/5).
  const pageKey = location.pathname.split("/")[1] || "home";

  const content = (
    <main id="main-content" className="min-w-0 flex-1 overflow-y-auto">
      <div key={pageKey} className="llc-fade-up h-full">
        <Outlet />
      </div>
    </main>
  );

  return (
    <div
      className="flex h-screen overflow-hidden bg-[#0A2540] text-white"
      style={{ height: "100dvh" }}
    >
      <style>{ANIMATIONS}</style>

      {signedIn ? (
        <>
          {/* Desktop sidebar */}
          <aside
            className={`relative z-20 hidden shrink-0 flex-col border-r border-white/10 bg-[#071d33] transition-[width] duration-300 ease-in-out md:flex ${
              collapsed ? "w-[76px]" : "w-64"
            }`}
          >
            <SidebarBody
              user={user}
              items={items}
              unread={unread}
              collapsed={collapsed}
              onLogout={handleLogout}
            />
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className="absolute -right-3 top-[52px] z-30 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-[#0A2540] text-white/60 shadow-md transition-all duration-200 hover:border-[#D4AF37]/60 hover:text-[#D4AF37]"
            >
              <Icon
                name="chevron"
                className={`h-3.5 w-3.5 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
              />
            </button>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Mobile top bar */}
            <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#071d33] px-4 md:hidden">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="relative -ml-2 rounded-lg p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <Icon name="menu" />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#D4AF37]" />
                )}
              </button>
              <span className="flex items-center gap-2 font-bold text-[#D4AF37]">
                <span>⚖️</span> Legal Law Connect
              </span>
              <span className="w-9" />
            </header>
            {content}
          </div>

          {/* Mobile drawer */}
          <div
            className="fixed inset-0 z-40 md:hidden"
            aria-hidden={!drawerOpen}
            style={{
              visibility: drawerOpen ? "visible" : "hidden",
              transition: `visibility 0s linear ${drawerOpen ? "0s" : "0.3s"}`,
            }}
          >
            <div
              onClick={() => setDrawerOpen(false)}
              className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${
                drawerOpen ? "opacity-100" : "opacity-0"
              }`}
            />
            <aside
              className={`absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-white/10 bg-[#071d33] transition-transform duration-300 ease-out ${
                drawerOpen ? "translate-x-0" : "-translate-x-full"
              }`}
            >
              <SidebarBody
                user={user}
                items={items}
                unread={unread}
                collapsed={false}
                onNavigate={() => setDrawerOpen(false)}
                onLogout={handleLogout}
                onClose={() => setDrawerOpen(false)}
              />
            </aside>
          </div>
        </>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-6 md:px-8">
            <button type="button" onClick={() => navigate("/")} className="flex items-center gap-2">
              <span className="text-2xl">⚖️</span>
              <span className="text-xl font-bold text-[#D4AF37]">Legal Law Connect</span>
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="px-4 py-2 text-sm text-white/70 transition hover:text-white"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="rounded-lg bg-[#D4AF37] px-5 py-2 text-sm font-semibold text-[#0A2540] transition hover:bg-yellow-400"
              >
                Get Started
              </button>
            </div>
          </header>
          {content}
        </div>
      )}
    </div>
  );
}

export default AppLayout;