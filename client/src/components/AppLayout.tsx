import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AuthApiError, useAuth } from "../auth/AuthContext";
import { ApiError, apiRequest } from "../api/client";
import AppIcon, { type AppIconName } from "./AppIcon";

const navigation: { label: string; path: string; icon: AppIconName }[] = [
  { label: "Overview", path: "/dashboard", icon: "overview" },
  { label: "Activities", path: "/activities", icon: "activities" },
  { label: "Habits", path: "/habits", icon: "habits" },
  { label: "Goals", path: "/goals", icon: "goals" },
  { label: "Daily Planner", path: "/planner", icon: "calendar" },
  { label: "Calendar", path: "/calendar", icon: "calendar" },
  { label: "Analytics", path: "/analytics", icon: "analytics" },
  { label: "What-if Simulator", path: "/simulator", icon: "simulator" },
  { label: "AI Coach", path: "/coach", icon: "coach" },
];

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/activities": "Activities",
  "/habits": "Habits",
  "/goals": "Goals",
  "/planner": "Daily Planner",
  "/calendar": "Calendar",
  "/analytics": "Analytics",
  "/simulator": "What-if Simulator",
  "/coach": "AI Coach",
  "/notifications": "Notifications",
  "/settings": "Settings",
};

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout, expireSession } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const title = pageTitles[pathname] ?? "Overview";
  const initials = user?.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
  const closeDrawer = () => setDrawerOpen(false);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const timezone = user?.preferences?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const result = await apiRequest(`/notifications/unread-count?timezone=${encodeURIComponent(timezone)}`);
      if (typeof result === "object" && result !== null && "success" in result && result.success === true && "data" in result &&
        typeof result.data === "object" && result.data !== null && "count" in result.data && typeof result.data.count === "number") {
        setUnreadCount(Math.max(0, result.data.count));
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expireSession();
    }
  }, [expireSession, user?.preferences?.timezone]);

  useEffect(() => {
    void refreshUnreadCount();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshUnreadCount();
    }, 5 * 60 * 1000);
    const onFocus = () => { void refreshUnreadCount(); };
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", onFocus); };
  }, [refreshUnreadCount]);

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(error instanceof AuthApiError ? error.message : "Unable to sign out. Please try again.");
    }
  };

  return (
    <div className="app-shell">
      {drawerOpen && (
        <button
          type="button"
          className="app-drawer-backdrop"
          aria-label="Close navigation menu"
          onClick={closeDrawer}
        />
      )}
      <aside className={`app-sidebar${drawerOpen ? " app-sidebar-open" : ""}`} aria-label="Application sidebar">
        <div className="app-brand-row">
          <Link className="app-brand" to="/dashboard" onClick={closeDrawer} aria-label="LifeOS overview">
            <span className="app-brand-mark"><span /></span>
            <span>life<span>os</span></span>
          </Link>
          <button className="app-mobile-close" type="button" onClick={closeDrawer} aria-label="Close navigation">
            <AppIcon name="close" />
          </button>
        </div>
        <div className="app-workspace">
          <div className="workspace-avatar">L</div>
          <div><strong>My LifeOS</strong><span>Personal workspace</span></div>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <span className="app-nav-label">WORKSPACE</span>
        <nav className="app-navigation" aria-label="Workspace navigation">
          {navigation.map(({ label, path, icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/dashboard"}
              className={({ isActive }) => `app-nav-link${isActive ? " app-nav-active" : ""}`}
              onClick={closeDrawer}
            >
              <AppIcon name={icon} />
              <span>{label}</span>
              {label === "AI Coach" && <span className="nav-new-badge">NEW</span>}
            </NavLink>
          ))}
        </nav>
        <div className="app-sidebar-bottom">
          <NavLink
            to="/settings"
            className={({ isActive }) => `app-nav-link${isActive ? " app-nav-active" : ""}`}
            onClick={closeDrawer}
          >
            <AppIcon name="settings" />
            <span>Settings</span>
          </NavLink>
          <div className="app-sidebar-profile">
            <div className="profile-avatar">{initials}</div>
            <div><strong>{user?.name}</strong><span>{user?.email}</span></div>
            <button className="app-logout-button" type="button" onClick={handleLogout}>Log out</button>
          </div>
          {logoutError && <p className="app-logout-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-leading">
            <button
              type="button"
              className="app-mobile-menu"
              aria-label={drawerOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(!drawerOpen)}
            >
              <AppIcon name={drawerOpen ? "close" : "menu"} />
            </button>
            <div className="topbar-title-wrap"><span className="topbar-parent">LifeOS</span><span className="topbar-divider">/</span><h1>{title}</h1></div>
          </div>
          <div className="topbar-actions">
            <label className="app-search">
              <AppIcon name="search" size={16} />
              <input aria-label="Search (visual only)" placeholder="Search anything..." readOnly />
              <kbd>⌘ K</kbd>
            </label>
            <Link className="topbar-icon-button" to="/notifications" aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}>
              <AppIcon name="notifications" />
              {unreadCount > 0 && <span className="topbar-notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </Link>
            <div className="topbar-profile" aria-label={`Signed in as ${user?.name}`}>
              <span className="profile-avatar">{initials}</span><span className="profile-name">{user?.name}</span>
            </div>
          </div>
        </header>
        <main className="app-content"><Outlet context={{ refreshUnreadCount }} /></main>
      </div>
    </div>
  );
}
