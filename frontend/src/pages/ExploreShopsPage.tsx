import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { DELIVERY_LOCATIONS, Navbar } from "../components/organisms/Navbar";
import { PORTAL_CONFIG } from "../config/portal-config";
import type { PaginationMeta, PublicUser } from "../types/identity";
import type { ShopDto } from "../types/marketplace";

const SHOP_CATEGORIES = [
  { id: "all", label: "All Shops", imageUrl: "/images/home-hero.jpg" },
  { id: "supermarkets", label: "Supermarkets", imageUrl: "/images/cat-grains-staples.jpg" },
  { id: "vegetables", label: "Vegetables", imageUrl: "/images/cat-fruits-vegetables.jpg" },
  { id: "fruits", label: "Fruits", imageUrl: "/images/cat-fruits-vegetables.jpg" },
  { id: "organic", label: "Organic", imageUrl: "/images/cat-organic-produce.jpg" },
  { id: "meat", label: "Meat & Seafood", imageUrl: "/images/cat-meat-seafood.jpg" },
  { id: "bakery", label: "Bakery & Dairy", imageUrl: "/images/cat-dairy-bakery.jpg" },
  { id: "beverages", label: "Snacks & Drinks", imageUrl: "/images/cat-snacks-beverages.jpg" },
] as const;

const AVATAR_TONES = [
  "bg-primary-container text-on-primary-container",
  "bg-secondary-container text-on-secondary-container",
  "bg-accent-container text-on-accent-container",
] as const;

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function readFavoriteShops(): string[] {
  const raw = localStorage.getItem("cooksy_favorite_shops");
  if (!raw) return [];
  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

function getShopInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function matchesShopCategory(shopCategory: string, filterCat: string): boolean {
  if (filterCat === "all") return true;
  const cat = shopCategory.toLowerCase();
  if (filterCat === "supermarkets") {
    return cat.includes("supermarket") || cat.includes("grocery") || cat.includes("general");
  }
  if (filterCat === "vegetables") {
    return cat.includes("vegetable") || cat.includes("produce") || cat.includes("organic");
  }
  if (filterCat === "fruits") {
    return cat.includes("fruit") || cat.includes("produce") || cat.includes("organic");
  }
  if (filterCat === "meat") {
    return cat.includes("meat") || cat.includes("seafood") || cat.includes("poultry");
  }
  if (filterCat === "bakery") {
    return cat.includes("bakery") || cat.includes("dairy") || cat.includes("bread");
  }
  if (filterCat === "beverages") {
    return cat.includes("snack") || cat.includes("beverage") || cat.includes("drink");
  }
  return cat.includes(filterCat);
}

export function ExploreShopsPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<PublicUser | null>(() => readStoredUser());

  const [shops, setShops] = useState<ShopDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [cartCount, setCartCount] = useState(0);
  const [favoriteShopIds, setFavoriteShopIds] = useState<Set<string>>(
    () => new Set(readFavoriteShops()),
  );

  // Header location
  const [selectedLocation, setSelectedLocation] = useState<string>(DELIVERY_LOCATIONS[0]);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  // Search & filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [minRating, setMinRating] = useState("0");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [deliveryFilter, setDeliveryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recommended");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user) {
      navigate("/login", { replace: true });
      return;
    }
    if (user.role === "SHOPKEEPER") {
      navigate("/shopkeeper/dashboard", { replace: true });
    }
  }, [navigate, user]);

  const loadShopsAndCart = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "CUSTOMER") return;

    setLoading(true);
    setError("");
    try {
      const [shopsRes, cart] = await Promise.all([
        marketplaceApi.listPublicShops({
          page,
          limit: 12,
          search: search.trim() || undefined,
        }),
        marketplaceApi.getCart(token),
      ]);
      setShops(shopsRes.items);
      setPagination(shopsRes.pagination);
      setCartCount(cart.itemCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't load shops right now.");
    } finally {
      setLoading(false);
    }
  }, [page, search, user]);

  useEffect(() => {
    void loadShopsAndCart();
  }, [loadShopsAndCart]);

  const filteredShops = useMemo(() => {
    const list = shops.filter((shop) => {
      if (!matchesShopCategory(shop.category, categoryFilter)) return false;

      if (availabilityFilter === "open" || availabilityFilter === "accepting") {
        if (!shop.isOpen) return false;
      } else if (availabilityFilter === "closed") {
        if (shop.isOpen) return false;
      }

      if (deliveryFilter === "delivery" && !shop.deliveryAvailable) return false;
      if (deliveryFilter === "pickup" && !shop.pickupAvailable) return false;

      return true;
    });

    const sorted = [...list];
    if (sortBy === "free_delivery") {
      sorted.sort((a, b) => a.deliveryFee - b.deliveryFee);
    } else if (sortBy === "min_order") {
      sorted.sort((a, b) => a.minOrderAmount - b.minOrderAmount);
    } else if (sortBy === "name") {
      sorted.sort((a, b) => a.shopName.localeCompare(b.shopName));
    } else {
      sorted.sort((a, b) => Number(b.isOpen) - Number(a.isOpen));
    }

    return sorted;
  }, [availabilityFilter, categoryFilter, deliveryFilter, shops, sortBy]);

  const handleToggleFavoriteShop = (shopId: string) => {
    setFavoriteShopIds((prev) => {
      const next = new Set(prev);
      if (next.has(shopId)) {
        next.delete(shopId);
      } else {
        next.add(shopId);
      }
      localStorage.setItem("cooksy_favorite_shops", JSON.stringify([...next]));
      return next;
    });
  };

  const clearAllFilters = () => {
    setPage(1);
    setSearch("");
    setCategoryFilter("all");
    setMinRating("0");
    setAvailabilityFilter("all");
    setDeliveryFilter("all");
    setSortBy("recommended");
  };

  const handleSignOut = () => {
    const targetLogin =
      user && user.role !== "ADMIN" ? PORTAL_CONFIG[user.role].loginPath : "/login";
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    setUser(null);
    navigate(targetLogin);
  };

  if (!user) return null;

  const pageNumbers = Array.from(
    { length: Math.max(1, pagination.totalPages) },
    (_, idx) => idx + 1,
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body">
      <Navbar
        user={user}
        cartCount={cartCount}
        searchQuery={search}
        onSearchChange={(value) => {
          setPage(1);
          setSearch(value);
        }}
        location={selectedLocation}
        onLocationChange={setSelectedLocation}
        onSignOut={handleSignOut}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col gap-10">
        {/* PAGE HEADING */}
        <section
          aria-label="Explore Shops header"
          className="rounded-xl border border-outline-variant bg-surface-card p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-6"
        >
          <div className="flex flex-col gap-2.5 max-w-2xl">
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-secondary-container px-3 py-1 text-on-secondary-container">
              <MaterialIcon name="storefront" />
              <span className="font-label text-label-sm">Multi-Vendor Local Marketplace</span>
            </div>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-primary">
              Discover Grocery Shops Near You
            </h1>
            <p className="font-body text-body-lg text-on-surface-muted">
              Find fresh groceries, trusted local stores and everything your kitchen needs.
            </p>
          </div>

          <div className="relative flex flex-col items-start md:items-end gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-subtle px-4 py-2">
              <MaterialIcon name="location_on" className="text-primary" />
              <span className="font-body text-body-md text-on-surface">
                Showing shops near <strong className="font-semibold">{selectedLocation}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowLocationPicker((prev) => !prev)}
              className="font-label text-label-md text-primary hover:underline px-1"
            >
              Change Location
            </button>

            {showLocationPicker && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-outline-variant bg-surface-card p-1.5 shadow-lg z-30">
                {DELIVERY_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setSelectedLocation(loc);
                      setShowLocationPicker(false);
                    }}
                    className="w-full text-left rounded-md px-3 py-2 font-body text-body-md text-on-surface hover:bg-surface-subtle"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SHOP SEARCH & FILTERING TOOLBAR */}
        <section
          aria-label="Search and filter grocery shops"
          className="rounded-xl border border-outline-variant bg-surface-card p-5 shadow-sm flex flex-col gap-4"
        >
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search by shop name or location..."
                aria-label="Search by shop name or location"
                className="w-full rounded-md border border-outline-variant bg-surface-subtle py-3 pl-11 pr-4 font-body text-body-md text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-card px-4 py-3 font-label text-label-md text-on-surface-muted hover:border-primary hover:text-primary transition-colors shrink-0"
            >
              <MaterialIcon name="filter_alt_off" />
              <span>Clear All Filters</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <select
              aria-label="Shop Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface-card py-2.5 px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {SHOP_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.id === "all" ? "Category: All Shops" : cat.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Minimum Rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface-card py-2.5 px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="0">Rating: Any</option>
              <option value="4.5">4.5 and above</option>
              <option value="4.0">4.0 and above</option>
              <option value="3.5">3.5 and above</option>
            </select>

            <select
              aria-label="Availability"
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface-card py-2.5 px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Availability: All</option>
              <option value="open">Open Now</option>
              <option value="closed">Closed</option>
              <option value="accepting">Accepting Orders</option>
            </select>

            <select
              aria-label="Delivery Option"
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface-card py-2.5 px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Delivery: All Options</option>
              <option value="delivery">Delivery Available</option>
              <option value="pickup">Pickup Available</option>
            </select>

            <select
              aria-label="Sort By"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface-card py-2.5 px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="recommended">Sort: Recommended (Open First)</option>
              <option value="free_delivery">Lowest Delivery Fee</option>
              <option value="min_order">Lowest Min. Order</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </section>

        {/* BROWSE SHOP CATEGORIES */}
        <section aria-label="Browse Shop Categories" className="flex flex-col gap-5">
          <h2 className="font-headline text-headline-md text-on-surface">Browse Shop Categories</h2>

          <div className="grid grid-flow-col auto-cols-[132px] lg:grid-flow-row lg:grid-cols-8 gap-3.5 overflow-x-auto pb-2 lg:pb-0">
            {SHOP_CATEGORIES.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`flex flex-col items-center gap-2.5 rounded-xl p-3.5 text-center transition-colors ${
                    active
                      ? "border-2 border-primary bg-primary-container/25"
                      : "border border-outline-variant bg-surface-card hover:border-primary"
                  }`}
                >
                  <img
                    src={cat.imageUrl}
                    alt={cat.label}
                    className="h-16 w-16 rounded-full object-cover border border-outline-variant"
                  />
                  <span
                    className={`font-label text-label-md ${
                      active ? "text-primary" : "text-on-surface"
                    }`}
                  >
                    {cat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* AVAILABLE GROCERY SHOPS */}
        <section aria-label="Available Grocery Shops" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg text-on-surface">
                Available Grocery Shops
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Explore local stores and discover fresh products.
              </p>
            </div>
            <span className="font-label text-label-md text-on-surface-muted tabular-nums">
              Showing {filteredShops.length} independent{" "}
              {filteredShops.length === 1 ? "vendor" : "vendors"}
            </span>
          </div>

          {error ? (
            <div className="rounded-xl border border-error/25 bg-error-container p-8 text-center flex flex-col items-center gap-3">
              <MaterialIcon name="cloud_off" className="h-10 w-10 text-error" />
              <p className="font-body text-body-md text-on-error-container">{error}</p>
              <button
                type="button"
                onClick={() => void loadShopsAndCart()}
                className="mt-1 rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : loading ? (
            <p className="font-body text-body-md text-on-surface-muted py-6">
              Loading approved grocery shops...
            </p>
          ) : filteredShops.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-card p-10 text-center flex flex-col items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-subtle text-on-surface-muted">
                <MaterialIcon name="store_off" className="h-7 w-7" />
              </div>
              <h3 className="font-headline text-headline-md text-on-surface-card">
                No Shops Found
              </h3>
              <p className="font-body text-body-md text-on-surface-muted max-w-md">
                Try changing your search or filters to discover more stores.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-2 rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {filteredShops.map((shop, idx) => {
                const shopBanner = shop.coverImageUrl || shop.storefrontImageUrl || shop.logoUrl;
                const isFav = favoriteShopIds.has(shop.id);
                const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];

                return (
                  <article
                    key={shop.id}
                    className="flex flex-col rounded-xl border border-outline-variant bg-surface-card overflow-hidden shadow-sm h-full"
                  >
                    <div className="relative h-48 w-full bg-surface-subtle">
                      {shopBanner ? (
                        <img
                          src={shopBanner}
                          alt={shop.shopName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-primary-container/60 to-secondary-container/40 text-primary">
                          <MaterialIcon name="storefront" className="h-10 w-10 mb-1" />
                          <span className="font-label text-label-sm">{shop.category}</span>
                        </div>
                      )}
                      <span className="absolute top-3 left-3 rounded-full bg-surface-card/95 px-2.5 py-1 font-label text-label-sm text-primary border border-outline-variant">
                        Independent Vendor
                      </span>
                      <button
                        type="button"
                        aria-label={`Save ${shop.shopName}`}
                        onClick={() => handleToggleFavoriteShop(shop.id)}
                        className={`absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                          isFav
                            ? "bg-error text-on-error"
                            : "bg-surface-card/95 text-on-surface-muted hover:text-error"
                        }`}
                      >
                        <MaterialIcon name="favorite" />
                      </button>
                    </div>

                    <div className="flex flex-col flex-1 justify-between gap-4 p-5">
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-headline text-title-md ${avatarTone}`}
                            aria-hidden="true"
                          >
                            {getShopInitials(shop.shopName)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <h3 className="font-headline text-title-md text-on-surface-card truncate">
                              {shop.shopName}
                            </h3>
                            <span className="font-label text-label-sm text-on-surface-muted capitalize">
                              {shop.category}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-on-surface-muted">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-on-surface">
                              <MaterialIcon name="star" className="text-accent h-4 w-4" />
                              <span>{shop.district}</span>
                            </span>
                            <span>•</span>
                            <span>{shop.operatingHours}</span>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-1 font-label text-label-sm shrink-0 ${
                              shop.isOpen
                                ? "bg-primary-container text-on-primary-container"
                                : "bg-error-container text-on-error-container"
                            }`}
                          >
                            {shop.isOpen ? "Open Now" : "Closed"}
                          </span>
                        </div>

                        <p className="font-body text-body-md text-on-surface-muted line-clamp-2">
                          {shop.description || `${shop.address}, ${shop.district}`}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {shop.deliveryAvailable && (
                            <span className="rounded-md bg-surface-subtle px-2.5 py-1 font-label text-label-sm text-on-surface">
                              Delivery Available
                            </span>
                          )}
                          {shop.pickupAvailable && (
                            <span className="rounded-md bg-surface-subtle px-2.5 py-1 font-label text-label-sm text-on-surface">
                              Pickup Available
                            </span>
                          )}
                          <span className="rounded-md bg-secondary-container/60 px-2.5 py-1 font-label text-label-sm text-on-secondary-container">
                            {shop.deliveryFee === 0
                              ? "Free Delivery"
                              : `Delivery ₹${shop.deliveryFee} • Min ₹${shop.minOrderAmount}`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard?shopId=${shop.id}#products`)}
                        className="w-full rounded-md bg-primary py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
                      >
                        Visit Shop
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* PAGINATION */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-outline-variant">
              <nav aria-label="Shop results pagination" className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-label text-label-md text-on-surface hover:border-primary disabled:bg-surface-subtle disabled:text-on-surface-muted disabled:cursor-not-allowed"
                >
                  <MaterialIcon name="chevron_left" />
                  <span>Previous</span>
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    aria-current={num === page ? "page" : undefined}
                    onClick={() => setPage(num)}
                    className={`h-9 w-9 rounded-md font-label text-label-md tabular-nums ${
                      num === page
                        ? "bg-primary text-on-primary"
                        : "border border-outline-variant bg-surface-card text-on-surface hover:border-primary"
                    }`}
                  >
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={page >= pagination.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-label text-label-md text-on-surface hover:border-primary disabled:bg-surface-subtle disabled:text-on-surface-muted disabled:cursor-not-allowed"
                >
                  <span>Next</span>
                  <MaterialIcon name="chevron_right" />
                </button>
              </nav>

              <span className="font-body text-body-sm text-on-surface-muted">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} shops)
              </span>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
