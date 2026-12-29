import { Link, Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { useTheme } from "../context/ThemeContext";
import { ChangeCredentialsModal } from "./ChangeCredentialsModal";
import { ForcePasswordChangeModal } from "./ForcePasswordChangeModal";
import { useNotifications } from "../context/NotificationContext";
import { useSellingMode } from "../context/SellingModeContext";
import { InAppToasts, NotificationPanel } from "./NotificationUI";
import { HanaLogo } from "./HanaLogo";
import { LivingHeartbeat } from "./LivingHeartbeat";
import { MaMLogoLink } from "./MaMLogoLink";
import { isAdminOrDev, isDeveloperSuperAdmin, ROLE_DEV_SUPER_ADMIN } from "../utils/roles";

const ShieldIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

// Clean professional SVGs for sidebar navigation
const DashboardIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

const ProductsIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const SalesIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
);

const ProfitIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);

const UsersIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const SettingsIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const AboutIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);

const SunIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);

const MoonIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const LogoutIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const BellIcon = () => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const MenuIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const BrandLogo = () => <HanaLogo variant="icon" size="sm" animated={true} />;

export const Layout = () => {
  const { user, logout } = useAuth();
  const { t, language, switchLanguage } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { unreadCount } = useNotifications();
  const location = useLocation();
  const isAdmin = isAdminOrDev(user?.role);
  const isDeveloper = isDeveloperSuperAdmin(user?.role);
  const { salesmanCanViewProfit } = useSellingMode();
  const canViewProfit = isAdmin || (user?.role === "salesman" && salesmanCanViewProfit);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showCredModal, setShowCredModal] = useState(false);
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const accountMenuRef = useRef(null);

  // Close mobile drawer & menus on route navigation
  useEffect(() => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname]);

  // Escape key & outside-click dismissal for drawer and account menu
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const onPointerDown = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  // Lock background scroll while mobile navigation drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
    logout();
  };

  const getRoleLabel = () => {
    if (user?.role === ROLE_DEV_SUPER_ADMIN) return "Developer Super Admin";
    if (user?.role === "admin") return t("common.admin");
    if (user?.role === "purchaser") return t("common.purchaser");
    return t("common.salesman");
  };

  const getUserInitial = () => {
    return (user?.name?.charAt(0) || "U").toUpperCase();
  };

  const navItems = [
    ...(user?.role !== "purchaser"
      ? [{ path: "/", label: t("nav.dashboard"), icon: <DashboardIcon /> }]
      : []),
    { path: "/products", label: t("nav.products"), icon: <ProductsIcon /> },
    ...(user?.role !== "purchaser"
      ? [{ path: "/sales", label: t("nav.sales"), icon: <SalesIcon /> }]
      : []),
    ...(canViewProfit
      ? [{ path: "/purchases", label: t("nav.purchases") || "Profit", icon: <ProfitIcon /> }]
      : []),
    ...(isAdmin
      ? [{ path: "/users", label: t("nav.users"), icon: <UsersIcon /> }]
      : []),
    ...(isAdmin
      ? [{ path: "/settings", label: t("nav.settings"), icon: <SettingsIcon /> }]
      : []),
    ...(isDeveloper
      ? [{ path: "/developer", label: "Developer Vault", icon: <ShieldIcon /> }]
      : []),
    { path: "/about", label: t("nav.about"), icon: <AboutIcon /> }
  ];

  return (
    <div className="app-shell">
      {/* Mobile Top Navigation Bar */}
      <header className="mobile-header">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => {
            setAccountMenuOpen(false);
            setMobileOpen(true);
          }}
          aria-label="Open menu"
          aria-expanded={mobileOpen}
        >
          <MenuIcon />
        </button>

        <div className="mobile-header-brand">
          <BrandLogo />
          <span className="mobile-brand-title">{t("app.title")}</span>
        </div>

        <div className="mobile-header-actions">
          <button
            type="button"
            className="mobile-theme-btn notification-bell-btn"
            onClick={() => {
              setAccountMenuOpen(false);
              setNotifPanelOpen(true);
            }}
            aria-label="Notifications"
            title="Notifications"
            style={{ position: "relative" }}
          >
            <BellIcon />
            {unreadCount > 0 && (
              <span className="notification-bell-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="mobile-theme-btn"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title={theme === "light" ? t("common.darkMode") : t("common.lightMode")}
          >
            {theme === "light" ? <MoonIcon /> : <SunIcon />}
          </button>

          <div className="mobile-account-wrap" ref={accountMenuRef}>
            <button
              type="button"
              className="mobile-theme-btn mobile-account-trigger"
              onClick={() => setAccountMenuOpen((prev) => !prev)}
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              title="Account & Logout"
            >
              {getUserInitial()}
            </button>

            {accountMenuOpen && (
              <div className="mobile-account-menu" role="menu" aria-label="Account menu">
                <div className="mobile-account-menu__profile">
                  <div className="user-avatar-circle">{getUserInitial()}</div>
                  <div className="mobile-account-menu__meta">
                    <strong>{user?.name || "User"}</strong>
                    <span className="user-role-badge">{getRoleLabel()}</span>
                  </div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  className="mobile-account-menu__item"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setShowCredModal(true);
                  }}
                >
                  <span>My Account Credentials</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="mobile-account-menu__item"
                  onClick={() => {
                    switchLanguage(language === "en" ? "am" : "en");
                    setAccountMenuOpen(false);
                  }}
                >
                  <span>{language === "en" ? "ቋንቋ: አማርኛ" : "Language: English"}</span>
                </button>

                <div className="mobile-account-menu__divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="mobile-account-menu__item mobile-account-menu__item--danger"
                  onClick={handleLogout}
                >
                  <LogoutIcon />
                  <span>{t("common.logout") || "Logout"}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop hover expand/collapse + Mobile slide-out drawer) */}
      <aside
        className={`sidebar glass-sidebar ${isHovered ? "sidebar--expanded" : ""} ${mobileOpen ? "sidebar--mobile-open" : ""}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        aria-label="Main Navigation"
      >
        {/* Sidebar Header / Brand + Mobile Close Button */}
        <div className="sidebar-header">
          <div className="sidebar-brand-icon">
            <BrandLogo />
          </div>
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-top">
              <h2 className="sidebar-title">HANA</h2>
              <span className="sidebar-subtitle">DRUG SHOP</span>
            </div>
            <LivingHeartbeat size="mini" className="sidebar-heartbeat" />
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon />
          </button>
        </div>

        {/* User Card - Clickable to change own credentials */}
        <button
          type="button"
          className="sidebar-user-card"
          onClick={() => {
            setMobileOpen(false);
            setShowCredModal(true);
          }}
          title="Click to update your username or password"
        >
          <div className="user-avatar-circle" title={user?.name || "User"}>
            {getUserInitial()}
          </div>
          <div className="user-details">
            <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <span className="user-name" title={user?.name}>
                {user?.name || "User"}
              </span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.6 }}>
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </div>
            <span className="user-role-badge">{getRoleLabel()}</span>
          </div>
        </button>

        {/* Navigation Items */}
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`sidebar-link ${isActive ? "active" : ""}`}
                title={item.label}
                onClick={() => setMobileOpen(false)}
              >
                <span className="sidebar-link-icon">{item.icon}</span>
                <span className="sidebar-link-label">{item.label}</span>
                {isActive && <span className="sidebar-active-indicator" />}
              </Link>
            );
          })}
        </nav>

        {/* Pinned Sidebar Footer: Utilities + Account Logout */}
        <div className="sidebar-footer">
          <div className="sidebar-footer-utils">
            {/* Language Toggle Button */}
            <button
              type="button"
              className="sidebar-action-btn lang-toggle-btn"
              onClick={() => switchLanguage(language === "en" ? "am" : "en")}
              title={language === "en" ? "አማርኛ (Amharic)" : "English"}
              aria-label="Switch language"
            >
              <span className="sidebar-action-icon" style={{ fontWeight: 800, fontSize: "0.82rem", letterSpacing: "0.02em" }}>
                {language === "en" ? "አማ" : "EN"}
              </span>
              <span className="sidebar-action-label">
                {language === "en" ? "አማርኛ" : "English"}
              </span>
            </button>

            <button
              type="button"
              className="sidebar-action-btn theme-toggle-btn"
              onClick={toggleTheme}
              title={theme === "light" ? t("common.darkMode") : t("common.lightMode")}
              aria-label="Toggle theme"
            >
              <span className="sidebar-action-icon">
                {theme === "light" ? <MoonIcon /> : <SunIcon />}
              </span>
              <span className="sidebar-action-label">
                {theme === "light" ? t("common.darkMode") : t("common.lightMode")}
              </span>
            </button>

            <button
              type="button"
              className="sidebar-action-btn notification-bell-btn"
              onClick={() => {
                setMobileOpen(false);
                setNotifPanelOpen(true);
              }}
              title={unreadCount > 0 ? `${unreadCount} notifications` : "Notifications"}
              aria-label="Open notifications"
            >
              <span className="sidebar-action-icon" style={{ position: "relative" }}>
                <BellIcon />
                {unreadCount > 0 && (
                  <span className="notification-bell-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </span>
              <span className="sidebar-action-label">
                Alerts {unreadCount > 0 && `(${unreadCount})`}
              </span>
            </button>
          </div>

          <div className="sidebar-account-actions">
            <span className="sidebar-account-section-label">Account Session</span>
            <button
              type="button"
              onClick={handleLogout}
              className="sidebar-action-btn logout-btn"
              title={t("common.logout") || "Logout"}
              aria-label={t("common.logout") || "Logout"}
            >
              <span className="sidebar-action-icon">
                <LogoutIcon />
              </span>
              <span className="sidebar-action-label">{t("common.logout") || "Logout"}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="content">
        <Outlet />
        {location.pathname !== "/about" && location.pathname !== "/sales" && (
          <footer className="app-content-footer" aria-label="Application footer">
            <MaMLogoLink variant="footer" label="About MaM App Studio" />
          </footer>
        )}
      </main>

      {/* User Account - Change Own Username & Password Modal */}
      <ChangeCredentialsModal
        isOpen={showCredModal}
        onClose={() => setShowCredModal(false)}
      />

      {/* Enforced Initial Password Change Gate */}
      <ForcePasswordChangeModal />

      {/* Real-time In-App Notifications */}
      <InAppToasts />
      <NotificationPanel
        isOpen={notifPanelOpen}
        onClose={() => setNotifPanelOpen(false)}
      />
    </div>
  );
};
