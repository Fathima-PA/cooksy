import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { marketplaceApi } from "../../api/marketplace-api";
import { MaterialIcon } from "../atoms/MaterialIcon";

interface AdminTemplateProps {
  title: string;
  subtitle?: string;
  headerSearch?: string;
  onHeaderSearchChange?: (value: string) => void;
  children: ReactNode;
}

const WEEK3_NAV_ITEMS = [
  { label: "Analytics", icon: "analytics", badge: "W3" },
  { label: "Orders", icon: "shopping_bag", badge: "W3" },
  { label: "Deliveries", icon: "local_shipping", badge: "W3" },
  { label: "Payments", icon: "payments", badge: "W3" },
  { label: "Commissions", icon: "percent", badge: "W3" },
  { label: "Refunds & Disputes", icon: "assignment_return", badge: "W3" },
  { label: "Community Management", icon: "forum", badge: "W4" },
  { label: "Reports & Moderation", icon: "flag", badge: "W4" },
  { label: "Offers & Coupons", icon: "local_offer", badge: "W4" },
  { label: "Support", icon: "support_agent", badge: "W4" },
] as const;

function getAdminInitials(email: string): string {
  const prefix = email.split("@")[0] ?? "AD";
  return prefix.slice(0, 2).toUpperCase();
}

export function AdminTemplate({
  title,
  subtitle,
  headerSearch,
  onHeaderSearchChange,
  children,
}: AdminTemplateProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [pendingShopCount, setPendingShopCount] = useState<number | null>(null);
  const [localSearch, setLocalSearch] = useState("");

  const adminEmail = localStorage.getItem("cooksy_admin_email") || "admin@cooksy.local";
  const todayLabel = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  useEffect(() => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) return;

    let active = true;
    marketplaceApi
      .adminListShops(token, { page: 1, limit: 1, status: "PENDING" })
      .then((res) => {
        if (active) setPendingShopCount(res.pagination.total);
      })
      .catch(() => {
        // Keep badge hidden if request fails
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAdminSignOut = () => {
    localStorage.removeItem("cooksy_admin_token");
    localStorage.removeItem("cooksy_admin_email");
    navigate("/admin/login");
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!onHeaderSearchChange && localSearch.trim()) {
      navigate(`/admin/shops?search=${encodeURIComponent(localSearch.trim())}`);
    }
  };

  const isOverview = location.pathname === "/admin/dashboard";
  const currentRoleQuery = new URLSearchParams(location.search).get("role");
  const isCustomers = location.pathname === "/admin/users" && currentRoleQuery === "CUSTOMER";
  const isShopkeepers = location.pathname === "/admin/users" && currentRoleQuery === "SHOPKEEPER";
  const isAllUsers = location.pathname === "/admin/users" && !currentRoleQuery;
  const isShops = location.pathname === "/admin/shops";

  const navClass = (active: boolean) =>
    active
      ? "flex items-center gap-3 px-3 py-2 rounded-md bg-light-secondary-container text-light-on-secondary-container font-semibold transition-colors duration-state-change"
      : "flex items-center gap-3 px-3 py-2 rounded-md text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change";

  const sidebarContent = (
    <div className="flex flex-col gap-5 p-4 h-full justify-between">
      <div className="flex flex-col gap-5">
        <Link
          to="/admin/dashboard"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 px-2 pt-1"
        >
          <div
            className="w-9 h-9 rounded-md bg-light-primary flex items-center justify-center shadow-sm shrink-0"
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <title>Cooksy Admin Logo</title>
              <path
                d="M12 3C7.58 3 4 6.58 4 11C4 15.42 7.58 19 12 19C16.42 19 20 15.42 20 11"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M13.5 3.2C16.8 4.1 19.3 6.8 19.9 10.2C16.4 10.5 13.8 7.9 13.5 3.2Z"
                fill="#90D6A9"
              />
              <circle cx="12" cy="12" r="2.5" fill="#FFFFFF" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-tight">
              Cooksy
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Admin Portal
            </span>
          </div>
        </Link>

        <nav aria-label="Cooksy Admin Navigation" className="flex flex-col gap-0.5">
          <Link
            to="/admin/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className={navClass(isOverview)}
          >
            <MaterialIcon
              name="dashboard"
              className={isOverview ? "text-light-primary" : "text-light-on-surface-variant"}
            />
            <span className="font-label text-label-md">Overview</span>
          </Link>

          <Link
            to="/admin/users?role=CUSTOMER"
            onClick={() => setMobileMenuOpen(false)}
            className={navClass(isCustomers)}
          >
            <MaterialIcon
              name="group"
              className={isCustomers ? "text-light-primary" : "text-light-on-surface-variant"}
            />
            <span className="font-label text-label-md">Customers</span>
          </Link>

          <Link
            to="/admin/users?role=SHOPKEEPER"
            onClick={() => setMobileMenuOpen(false)}
            className={navClass(isShopkeepers)}
          >
            <MaterialIcon
              name="badge"
              className={isShopkeepers ? "text-light-primary" : "text-light-on-surface-variant"}
            />
            <span className="font-label text-label-md">Shopkeepers</span>
          </Link>

          <Link
            to="/admin/users"
            onClick={() => setMobileMenuOpen(false)}
            className={navClass(isAllUsers)}
          >
            <MaterialIcon
              name="groups"
              className={isAllUsers ? "text-light-primary" : "text-light-on-surface-variant"}
            />
            <span className="font-label text-label-md">All Users</span>
          </Link>

          <Link
            to="/admin/shops"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md transition-colors duration-state-change ${
              isShops
                ? "bg-light-secondary-container text-light-on-secondary-container font-semibold"
                : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
            }`}
          >
            <span className="flex items-center gap-3">
              <MaterialIcon
                name="verified"
                className={isShops ? "text-light-primary" : "text-light-on-surface-variant"}
              />
              <span className="font-label text-label-md">Shop Approvals</span>
            </span>
            {pendingShopCount !== null && (
              <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                {pendingShopCount}
              </span>
            )}
          </Link>

          <div className="my-2 border-t border-light-outline-variant/50" />

          {WEEK3_NAV_ITEMS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-md text-light-on-surface-variant/75"
            >
              <span className="flex items-center gap-3">
                <MaterialIcon name={item.icon} />
                <span className="font-label text-label-md">{item.label}</span>
              </span>
              <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant font-label text-[11px]">
                {item.badge}
              </span>
            </div>
          ))}
        </nav>
      </div>

      <div className="pt-4 border-t border-light-outline-variant/60 flex flex-col gap-2">
        <Link
          to="/login"
          className="flex items-center gap-2 px-3 py-2 rounded-md font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
        >
          <MaterialIcon name="arrow_back" />
          <span>Customer Portal</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-light-background text-light-on-background font-body">
      {/* Desktop Permanent Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant/60">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close admin sidebar"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-on-surface/50"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-light-surface-container-lowest border-r border-light-outline-variant/60 overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Right Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-light-surface-container-lowest border-b border-light-outline-variant/60 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
            >
              <MaterialIcon name="menu" />
            </button>
            <span className="font-headline text-title-md text-light-on-surface truncate">
              {title}
            </span>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center flex-1 max-w-sm"
          >
            <label className="relative flex items-center w-full">
              <span className="sr-only">Search platform</span>
              <MaterialIcon
                name="search"
                className="text-light-outline absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={onHeaderSearchChange ? (headerSearch ?? "") : localSearch}
                onChange={(e) => {
                  if (onHeaderSearchChange) {
                    onHeaderSearchChange(e.target.value);
                  } else {
                    setLocalSearch(e.target.value);
                  }
                }}
                placeholder="Search shops, users..."
                className="w-full pl-9 pr-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant/70 text-light-on-surface placeholder:text-light-outline font-body text-body-sm focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors duration-state-change"
              />
            </label>
          </form>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/50 font-label text-label-sm text-light-on-surface-variant tabular-nums">
              <MaterialIcon name="calendar_today" className="h-4 w-4 text-light-primary" />
              {todayLabel}
            </span>

            <Link
              to="/admin/shops"
              aria-label="Pending shop notifications"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant/70 bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
            >
              <MaterialIcon name="notifications" />
              {pendingShopCount !== null && pendingShopCount > 0 && (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-light-error" />
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                aria-expanded={profileMenuOpen}
                aria-haspopup="true"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-light-outline-variant/70 bg-light-surface-container-lowest hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                <span className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm flex items-center justify-center">
                  {getAdminInitials(adminEmail)}
                </span>
                <span className="hidden sm:inline font-label text-label-md text-light-on-surface max-w-[140px] truncate">
                  {adminEmail.split("@")[0]}
                </span>
                <MaterialIcon
                  name="expand_more"
                  className="h-4 w-4 text-light-on-surface-variant"
                />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/80 shadow-md py-1.5 z-30">
                  <div className="px-3.5 py-2 border-b border-light-outline-variant/50">
                    <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                      {adminEmail}
                    </p>
                  </div>
                  <Link
                    to="/admin/users"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    <MaterialIcon name="manage_accounts" className="text-light-primary" />
                    <span className="font-body text-body-md">Users Console</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleAdminSignOut}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-light-error hover:bg-light-error-container/40 text-left"
                  >
                    <MaterialIcon name="logout" />
                    <span className="font-body text-body-md">Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {subtitle && (
            <div>
              <p className="font-body text-body-md text-light-on-surface-variant">{subtitle}</p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
