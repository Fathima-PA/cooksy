import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { PublicUser } from "../../types/identity";
import { MaterialIcon } from "../atoms/MaterialIcon";

interface NavbarProps {
  user?: PublicUser | null;
  cartCount?: number;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  location?: string;
  onLocationChange?: (location: string) => void;
  onSignOut?: () => void;
}

export const DELIVERY_LOCATIONS = [
  "Edappally, Kochi",
  "Kakkanad, Kochi",
  "Panampilly Nagar, Kochi",
] as const;

export function Navbar({
  user,
  cartCount = 0,
  searchQuery,
  onSearchChange,
  location: controlledLocation,
  onLocationChange,
  onSignOut,
}: NavbarProps) {
  const routeLocation = useLocation();
  const [internalLocation, setInternalLocation] = useState<string>(DELIVERY_LOCATIONS[0]);
  const [showLocations, setShowLocations] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const activeLocation = controlledLocation ?? internalLocation;
  const isShopkeeper = user?.role === "SHOPKEEPER";
  const homePath = isShopkeeper ? "/shopkeeper/dashboard" : "/dashboard";

  const isHomeActive = routeLocation.pathname === homePath;
  const isShopsActive = routeLocation.pathname.startsWith("/shops");
  const isWishlistActive = routeLocation.pathname === "/wishlist";

  const handleSelectLocation = (loc: string) => {
    setInternalLocation(loc);
    onLocationChange?.(loc);
    setShowLocations(false);
  };

  const initials = user?.fullName
    ? user.fullName
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "CK";

  return (
    <header className="sticky top-0 z-40 bg-surface-card border-b border-outline-variant">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
        {/* Left: Logo + Delivery Location */}
        <div className="flex items-center gap-5 shrink-0">
          <Link
            to={homePath}
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary shadow-sm"
              aria-hidden="true"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <title>Cooksy logo</title>
                <path
                  d="M12 3C7.5 3 4 6.5 4 11C4 15.5 7.5 19 12 19C16.5 19 20 15.5 20 11"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path d="M15 4C17.5 4 20 6 20 9C17 9 15 7 15 4Z" fill="#8BBF79" />
                <circle cx="12" cy="11" r="2.5" fill="#F2A65A" />
              </svg>
            </div>
            <span className="font-headline text-headline-md text-primary tracking-tight">
              Cooksy
            </span>
          </Link>

          {!isShopkeeper && (
            <div className="hidden sm:block relative">
              <button
                type="button"
                aria-expanded={showLocations}
                onClick={() => setShowLocations((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 text-left whitespace-nowrap transition-colors hover:border-primary"
              >
                <MaterialIcon name="location_on" className="text-primary" />
                <span className="font-label text-label-sm text-on-surface-muted">
                  Delivering to
                </span>
                <span className="font-label text-label-md text-on-surface">{activeLocation}</span>
                <MaterialIcon name="expand_more" className="text-on-surface-muted" />
              </button>

              {showLocations && (
                <div className="absolute left-0 mt-2 w-56 rounded-lg border border-outline-variant bg-surface-card p-1.5 shadow-lg z-50">
                  {DELIVERY_LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => handleSelectLocation(loc)}
                      className="w-full text-left rounded-md px-3 py-2 font-body text-body-md text-on-surface hover:bg-surface-subtle"
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center: Search Field + Stitch Nav Links */}
        <div className="hidden lg:flex items-center gap-6 flex-1 max-w-2xl mx-4">
          {!isShopkeeper && onSearchChange && (
            <div className="relative flex-1">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
              />
              <input
                type="search"
                value={searchQuery ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search shops, groceries and products..."
                aria-label="Search shops, groceries and products"
                className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2 pl-10 pr-4 font-body text-body-md text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          )}

          <nav aria-label="Primary navigation" className="flex items-center gap-5 shrink-0">
            <Link
              to={homePath}
              className={`font-label text-label-md transition-colors ${
                isHomeActive
                  ? "text-primary border-b-2 border-primary pb-0.5"
                  : "text-on-surface-muted hover:text-primary"
              }`}
            >
              {isShopkeeper ? "Store Console" : "Home"}
            </Link>
            {!isShopkeeper && (
              <>
                <Link
                  to="/shops"
                  className={`font-label text-label-md transition-colors ${
                    isShopsActive
                      ? "text-primary border-b-2 border-primary pb-0.5"
                      : "text-on-surface-muted hover:text-primary"
                  }`}
                >
                  Explore Shops
                </Link>
                <Link
                  to="/dashboard#ai-recipes"
                  className="font-label text-label-md text-on-surface-muted hover:text-primary transition-colors"
                >
                  AI Recipes
                </Link>
                <Link
                  to="/dashboard#community"
                  className="font-label text-label-md text-on-surface-muted hover:text-primary transition-colors"
                >
                  Community
                </Link>
              </>
            )}
          </nav>
        </div>

        {/* Right: Wishlist, Notifications, Cart, Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {!isShopkeeper && (
            <>
              <Link
                to="/wishlist"
                aria-label="Wishlist"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                  isWishlistActive
                    ? "bg-primary-container text-primary"
                    : "text-on-surface-muted hover:bg-surface-subtle hover:text-primary"
                }`}
              >
                <MaterialIcon name="favorite" />
              </Link>

              <Link
                to="/dashboard#products"
                aria-label="Notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-muted hover:bg-surface-subtle hover:text-primary transition-colors"
              >
                <MaterialIcon name="notifications" />
                <span
                  className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-accent"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/cart"
                aria-label="Shopping cart"
                className="relative inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-subtle px-3 py-1.5 text-on-surface hover:border-primary transition-colors"
              >
                <MaterialIcon name="shopping_cart" className="text-primary" />
                <span className="font-label text-label-md text-primary tabular-nums">
                  {cartCount}
                </span>
              </Link>
            </>
          )}

          <div className="relative">
            <button
              type="button"
              aria-label="Account menu"
              aria-expanded={showProfileMenu}
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="flex items-center gap-1.5 rounded-full p-0.5 border border-outline-variant hover:border-primary"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary font-label text-label-sm">
                {initials}
              </span>
              <MaterialIcon
                name="expand_more"
                className="hidden sm:inline text-on-surface-muted pr-1"
              />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-lg border border-outline-variant bg-surface-card p-2 shadow-lg z-50">
                {user && (
                  <div className="px-3 py-2 border-b border-outline-variant mb-1">
                    <p className="font-label text-label-md text-on-surface truncate">
                      {user.fullName}
                    </p>
                    <p className="font-body text-body-sm text-on-surface-muted truncate">
                      {user.email}
                    </p>
                  </div>
                )}
                {!isShopkeeper && (
                  <>
                    <Link
                      to="/account"
                      onClick={() => setShowProfileMenu(false)}
                      className="block rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                    >
                      My Account &amp; Profile
                    </Link>
                    <Link
                      to="/shops"
                      onClick={() => setShowProfileMenu(false)}
                      className="block rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                    >
                      Explore Shops
                    </Link>
                    <Link
                      to="/wishlist"
                      onClick={() => setShowProfileMenu(false)}
                      className="block rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                    >
                      My Wishlist
                    </Link>
                    <Link
                      to="/cart"
                      onClick={() => setShowProfileMenu(false)}
                      className="block rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                    >
                      My Cart ({cartCount})
                    </Link>
                  </>
                )}
                {onSignOut ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full flex items-center gap-2 rounded-md px-3 py-2 text-left font-label text-label-md text-error hover:bg-error-container/50"
                  >
                    <MaterialIcon name="logout" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="block rounded-md px-3 py-2 font-label text-label-md text-primary hover:bg-surface-subtle"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={showMobileMenu}
            onClick={() => setShowMobileMenu((prev) => !prev)}
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-md text-on-surface hover:bg-surface-subtle"
          >
            <MaterialIcon name="menu" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {showMobileMenu && (
        <div className="lg:hidden border-t border-outline-variant bg-surface-card px-4 py-4 flex flex-col gap-3">
          {!isShopkeeper && onSearchChange && (
            <div className="relative">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
              />
              <input
                type="search"
                value={searchQuery ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search shops, groceries and products..."
                aria-label="Mobile search"
                className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2 pl-10 pr-4 font-body text-body-md text-on-surface placeholder:text-outline"
              />
            </div>
          )}
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            <Link
              to={homePath}
              onClick={() => setShowMobileMenu(false)}
              className={`rounded-md px-3 py-2 font-label text-label-md ${
                isHomeActive
                  ? "text-primary bg-surface-subtle"
                  : "text-on-surface hover:bg-surface-subtle"
              }`}
            >
              {isShopkeeper ? "Store Console" : "Home"}
            </Link>
            {!isShopkeeper && (
              <>
                <Link
                  to="/account"
                  onClick={() => setShowMobileMenu(false)}
                  className="rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  My Account
                </Link>
                <Link
                  to="/shops"
                  onClick={() => setShowMobileMenu(false)}
                  className={`rounded-md px-3 py-2 font-label text-label-md ${
                    isShopsActive
                      ? "text-primary bg-surface-subtle"
                      : "text-on-surface hover:bg-surface-subtle"
                  }`}
                >
                  Explore Shops
                </Link>
                <Link
                  to="/wishlist"
                  onClick={() => setShowMobileMenu(false)}
                  className={`rounded-md px-3 py-2 font-label text-label-md ${
                    isWishlistActive
                      ? "text-primary bg-surface-subtle"
                      : "text-on-surface hover:bg-surface-subtle"
                  }`}
                >
                  Wishlist
                </Link>
                <Link
                  to="/cart"
                  onClick={() => setShowMobileMenu(false)}
                  className="rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  My Cart ({cartCount})
                </Link>
                <Link
                  to="/dashboard#ai-recipes"
                  onClick={() => setShowMobileMenu(false)}
                  className="rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  AI Recipes
                </Link>
                <Link
                  to="/dashboard#community"
                  onClick={() => setShowMobileMenu(false)}
                  className="rounded-md px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                >
                  Community
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
