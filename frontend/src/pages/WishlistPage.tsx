import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { Navbar } from "../components/organisms/Navbar";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { WishlistDto, WishlistItemDto } from "../types/marketplace";

type StockFilter = "all" | "in-stock" | "out-of-stock";
type SortOption = "recent" | "price-asc" | "price-desc" | "name-asc";

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function isItemInStock(item: WishlistItemDto): boolean {
  return item.isAvailable && item.availableStock > 0;
}

function formatPrice(amount: number): string {
  return `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export function WishlistPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [wishlist, setWishlist] = useState<WishlistDto | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [selectedShop, setSelectedShop] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const token = localStorage.getItem("cooksy_access_token") ?? "";

  const loadData = useCallback(async () => {
    const activeToken = localStorage.getItem("cooksy_access_token");
    if (!activeToken) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setLoadError("");
    try {
      const [wishlistData, cartData] = await Promise.all([
        marketplaceApi.getWishlist(activeToken),
        marketplaceApi.getCart(activeToken),
      ]);
      setWishlist(wishlistData);
      setCartCount(cartData.itemCount);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "We're having trouble connecting right now. Please check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const items = wishlist?.items ?? [];

  const shopOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.shopName))).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = items.filter((item) => {
      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.variantName.toLowerCase().includes(q) ||
        item.shopName.toLowerCase().includes(q);
      const matchesShop = selectedShop === "all" || item.shopName === selectedShop;
      const inStock = isItemInStock(item);
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "in-stock" && inStock) ||
        (stockFilter === "out-of-stock" && !inStock);

      return matchesSearch && matchesShop && matchesStock;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "price-asc") return a.unitPrice - b.unitPrice;
      if (sortBy === "price-desc") return b.unitPrice - a.unitPrice;
      if (sortBy === "name-asc") return a.productName.localeCompare(b.productName);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, search, selectedShop, stockFilter, sortBy]);

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  const handleRemove = async (item: WishlistItemDto) => {
    if (!token) return;
    setBusyVariantId(item.productVariantId);
    try {
      const updated = await marketplaceApi.removeFromWishlist(token, item.productVariantId);
      setWishlist(updated);
      showToast(`${item.productName} removed from your wishlist.`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to remove item", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleAddToCart = async (item: WishlistItemDto) => {
    if (!token) return;
    setBusyVariantId(item.productVariantId);
    try {
      const updatedCart = await marketplaceApi.addToCart(token, item.productVariantId, 1);
      setCartCount(updatedCart.itemCount);
      showToast(`Added ${item.productName} from ${item.shopName} to your cart.`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add item to cart", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleNotifyMe = (item: WishlistItemDto) => {
    showToast(`We'll notify you as soon as ${item.productName} is back in stock.`, "info");
  };

  const clearAllFilters = () => {
    setSearch("");
    setSelectedShop("all");
    setStockFilter("all");
    setSortBy("recent");
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
      <Navbar
        user={user}
        cartCount={cartCount}
        searchQuery={search}
        onSearchChange={setSearch}
        onSignOut={handleSignOut}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 flex-1">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-on-surface-muted"
        >
          <Link to="/dashboard" className="hover:text-primary transition-colors">
            Home
          </Link>
          <MaterialIcon name="chevron_right" className="h-4 w-4" />
          <span className="font-label text-label-sm text-on-surface" aria-current="page">
            My Wishlist
          </span>
        </nav>

        {/* Page Introduction Card */}
        <section
          aria-label="Wishlist introduction"
          className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-xl bg-accent-container text-accent">
              <MaterialIcon name="favorite" className="h-7 w-7 fill-current" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-lg text-on-surface">My Wishlist</h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Your favourite groceries, all in one place.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-primary-container/50 px-4 py-2 self-start sm:self-auto">
            <MaterialIcon name="bookmark_heart" className="text-primary" />
            <span className="font-label text-label-lg text-primary tabular-nums">
              {items.length} Saved Item{items.length === 1 ? "" : "s"}
            </span>
          </div>
        </section>

        {/* Search and Filter Toolbar */}
        {!loading && !loadError && items.length > 0 && (
          <section
            aria-label="Search and filter wishlist"
            className="rounded-xl border border-outline-variant bg-surface-card p-4 shadow-sm flex flex-col gap-3"
          >
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="relative flex-1">
                <MaterialIcon
                  name="search"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search your wishlist..."
                  aria-label="Search your wishlist"
                  className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2.5 pl-10 pr-4 font-body text-body-md text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowMobileFilters((prev) => !prev)}
                className="sm:hidden inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-subtle px-4 py-2.5 font-label text-label-md text-on-surface"
              >
                <MaterialIcon name="tune" />
                <span>Filters</span>
              </button>

              <button
                type="button"
                onClick={clearAllFilters}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-subtle px-4 py-2.5 font-label text-label-md text-on-surface hover:border-primary transition-colors shrink-0"
              >
                <MaterialIcon name="filter_alt_off" />
                <span>Clear Filters</span>
              </button>
            </div>

            <div
              className={`${showMobileFilters ? "grid" : "hidden"} sm:grid grid-cols-1 sm:grid-cols-3 gap-3`}
            >
              <select
                aria-label="Filter by shop"
                value={selectedShop}
                onChange={(e) => setSelectedShop(e.target.value)}
                className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="all">Shop: All Shops</option>
                {shopOptions.map((shopName) => (
                  <option key={shopName} value={shopName}>
                    {shopName}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by availability"
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value as StockFilter)}
                className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="all">Availability: All</option>
                <option value="in-stock">In Stock</option>
                <option value="out-of-stock">Out of Stock</option>
              </select>

              <select
                aria-label="Sort wishlist"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="recent">Sort: Recently Added</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A-Z</option>
              </select>

              <button
                type="button"
                onClick={clearAllFilters}
                className="sm:hidden inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-subtle px-4 py-2 font-label text-label-md text-on-surface hover:border-primary transition-colors"
              >
                <MaterialIcon name="filter_alt_off" />
                <span>Clear Filters</span>
              </button>
            </div>
          </section>
        )}

        {/* Loading Skeleton State */}
        {loading && (
          <section
            aria-label="Loading wishlist items"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5"
          >
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-xl border border-outline-variant bg-surface-card p-3 sm:p-4 flex flex-col gap-3 animate-pulse"
              >
                <div className="aspect-[4/3] rounded-lg bg-surface-subtle" />
                <div className="h-3 w-2/3 rounded bg-surface-subtle" />
                <div className="h-4 w-4/5 rounded bg-surface-subtle" />
                <div className="h-9 w-full rounded-md bg-surface-subtle" />
              </div>
            ))}
          </section>
        )}

        {/* Network Error State */}
        {!loading && loadError && (
          <section className="rounded-xl border border-error/40 bg-surface-card p-8 sm:p-12 shadow-sm flex flex-col items-center justify-center text-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-error-container text-error">
              <MaterialIcon name="wifi_off" className="h-8 w-8" />
            </div>
            <div className="flex flex-col gap-1.5 max-w-md">
              <h2 className="font-headline text-headline-md text-on-surface">
                Couldn&apos;t load your wishlist
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
            >
              <MaterialIcon name="refresh" />
              <span>Retry</span>
            </button>
          </section>
        )}

        {/* Empty Wishlist State */}
        {!loading && !loadError && items.length === 0 && (
          <section className="rounded-xl border border-outline-variant bg-surface-card p-8 sm:p-12 shadow-sm flex flex-col items-center justify-center text-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-container text-accent">
              <MaterialIcon name="favorite" className="h-10 w-10 fill-current" />
            </div>
            <div className="flex flex-col gap-1.5 max-w-md">
              <h2 className="font-headline text-headline-md text-on-surface">
                Your wishlist is empty!
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Save your favourite groceries and find them here whenever you need them.
              </p>
            </div>
            <Link
              to="/shops"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
            >
              Explore Shops
            </Link>
          </section>
        )}

        {/* No Search Results State */}
        {!loading && !loadError && items.length > 0 && filteredItems.length === 0 && (
          <section className="rounded-xl border border-outline-variant bg-surface-card p-8 sm:p-12 shadow-sm flex flex-col items-center justify-center text-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-subtle text-on-surface-muted">
              <MaterialIcon name="search_off" className="h-8 w-8" />
            </div>
            <div className="flex flex-col gap-1.5 max-w-md">
              <h2 className="font-headline text-headline-md text-on-surface">
                No matching items found
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Try adjusting your search or clearing the active shop and availability filters.
              </p>
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="rounded-md bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
            >
              Reset Filters
            </button>
          </section>
        )}

        {/* Wishlist Grid */}
        {!loading && !loadError && filteredItems.length > 0 && (
          <section
            aria-label="Saved wishlist products"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 items-stretch"
          >
            {filteredItems.map((item) => {
              const inStock = isItemInStock(item);
              const isBusy = busyVariantId === item.productVariantId;

              return (
                <article
                  key={item.id}
                  className="min-w-0 rounded-xl border border-outline-variant bg-surface-card overflow-hidden shadow-sm flex flex-col justify-between transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="relative aspect-[4/3] bg-surface-subtle overflow-hidden">
                      {item.productImageUrl ? (
                        <img
                          src={item.productImageUrl}
                          alt={item.productName}
                          className={`h-full w-full object-cover ${inStock ? "" : "opacity-75"}`}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-on-surface-muted">
                          <MaterialIcon name="grocery" className="h-10 w-10" />
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRemove(item)}
                        aria-label={`Remove ${item.productName} from wishlist`}
                        className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-surface-card/90 text-error shadow-sm hover:bg-surface-card transition-colors disabled:opacity-50"
                      >
                        <MaterialIcon name="favorite" className="fill-current" />
                      </button>
                    </div>

                    <div className="p-3 sm:p-4 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-primary">
                        <span className="inline-flex items-center gap-1 font-label text-label-sm truncate">
                          <MaterialIcon name="storefront" className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.shopName}</span>
                        </span>
                        {inStock && item.availableStock <= 5 && (
                          <span className="font-label text-label-sm text-accent shrink-0 tabular-nums">
                            {item.availableStock} left
                          </span>
                        )}
                      </div>

                      <h2 className="font-headline text-title-md text-on-surface leading-snug">
                        {item.productName}
                      </h2>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {item.variantName} • {item.unit}
                      </p>

                      <div className="flex flex-wrap items-baseline gap-2 pt-1">
                        <span
                          className={`font-headline text-title-md tabular-nums ${
                            inStock ? "text-primary" : "text-on-surface-muted"
                          }`}
                        >
                          {formatPrice(item.unitPrice)}
                        </span>
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 font-label text-label-sm ${
                            inStock
                              ? "bg-secondary-container text-on-secondary-container"
                              : "bg-error-container text-on-error-container"
                          }`}
                        >
                          {inStock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 pt-0 flex flex-col gap-2">
                    {inStock ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAddToCart(item)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-60"
                      >
                        <MaterialIcon name="add_shopping_cart" />
                        <span>{isBusy ? "Adding..." : "Add to Cart"}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-surface-subtle px-3 py-2 font-label text-label-md text-on-surface-muted cursor-not-allowed"
                        >
                          Add to Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNotifyMe(item)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-primary bg-surface-card px-3 py-1.5 font-label text-label-sm text-primary hover:bg-primary-container/30 transition-colors"
                        >
                          <MaterialIcon name="notifications_active" className="h-4 w-4" />
                          <span>Notify Me</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
