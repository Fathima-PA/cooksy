import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { Navbar } from "../components/organisms/Navbar";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { CartDto, InventoryItemDto, ProductDto, ShopDto } from "../types/marketplace";

type SortMode = "recommended" | "price_asc" | "price_desc";
type AvailabilityMode = "all" | "in-stock" | "out-of-stock";

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function readFollowedShops(): Set<string> {
  try {
    const raw = localStorage.getItem("cooksy_followed_shops");
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function getShopInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function ShopDetailsPage() {
  const { shopId = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [shop, setShop] = useState<ShopDto | null>(null);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, InventoryItemDto>>({});
  const [wishlistVariantIds, setWishlistVariantIds] = useState<Set<string>>(new Set());
  const [cart, setCart] = useState<CartDto | null>(null);
  const [followedShops, setFollowedShops] = useState<Set<string>>(() => readFollowedShops());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMoreInfo, setShowMoreInfo] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortMode>("recommended");
  const [availability, setAvailability] = useState<AvailabilityMode>("all");

  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, string>>(
    {},
  );
  const [qtyByProduct, setQtyByProduct] = useState<Record<string, number>>({});
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

  const token = localStorage.getItem("cooksy_access_token") ?? "";

  const loadShopPage = useCallback(async () => {
    const activeToken = localStorage.getItem("cooksy_access_token");
    if (!activeToken) {
      navigate("/login", { replace: true });
      return;
    }
    if (!shopId) {
      setError("Invalid shop identifier");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [shopData, productResult, wishlistData, cartData] = await Promise.all([
        marketplaceApi.getPublicShop(shopId),
        marketplaceApi.searchProducts({ shopId, limit: 50 }),
        marketplaceApi.getWishlist(activeToken),
        marketplaceApi.getCart(activeToken),
      ]);

      setShop(shopData);
      setProducts(productResult.items);
      setCart(cartData);
      setWishlistVariantIds(new Set(wishlistData.items.map((item) => item.productVariantId)));

      const allVariantIds = productResult.items.flatMap((product) =>
        product.variants.map((variant) => variant.id),
      );
      if (allVariantIds.length > 0) {
        const stockList = await marketplaceApi.getStockBatch(allVariantIds);
        const mapped: Record<string, InventoryItemDto> = {};
        for (const item of stockList) {
          mapped[item.productVariantId] = item;
        }
        setStockMap(mapped);
      } else {
        setStockMap({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shop details");
    } finally {
      setLoading(false);
    }
  }, [navigate, shopId]);

  useEffect(() => {
    void loadShopPage();
  }, [loadShopPage]);

  const categoryTabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of products) {
      if (product.categoryId && product.categoryName) {
        map.set(product.categoryId, product.categoryName);
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = products.filter((product) => {
      const activeVariantId = selectedVariantByProduct[product.id] ?? product.variants[0]?.id;
      const activeVariant =
        product.variants.find((v) => v.id === activeVariantId) ?? product.variants[0];
      const stock = activeVariant ? stockMap[activeVariant.id] : undefined;
      const inStock = Boolean(
        activeVariant &&
          product.shopIsOpen &&
          product.isActive &&
          activeVariant.isActive &&
          stock?.isAvailable &&
          stock.availableStock > 0,
      );

      const matchesCategory = selectedCategory === "all" || product.categoryId === selectedCategory;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.categoryName.toLowerCase().includes(q) ||
        (product.description ?? "").toLowerCase().includes(q);
      const matchesStock =
        availability === "all" ||
        (availability === "in-stock" && inStock) ||
        (availability === "out-of-stock" && !inStock);

      return matchesCategory && matchesSearch && matchesStock;
    });

    return [...list].sort((a, b) => {
      const priceA =
        (a.variants.find((v) => v.id === selectedVariantByProduct[a.id]) ?? a.variants[0])?.price ??
        0;
      const priceB =
        (b.variants.find((v) => v.id === selectedVariantByProduct[b.id]) ?? b.variants[0])?.price ??
        0;

      if (sortBy === "price_asc") return priceA - priceB;
      if (sortBy === "price_desc") return priceB - priceA;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    products,
    search,
    selectedCategory,
    availability,
    sortBy,
    selectedVariantByProduct,
    stockMap,
  ]);

  const isFollowed = shop ? followedShops.has(shop.id) : false;

  const handleToggleFollow = () => {
    if (!shop) return;
    setFollowedShops((prev) => {
      const next = new Set(prev);
      if (next.has(shop.id)) {
        next.delete(shop.id);
        showToast(`Unfollowed ${shop.shopName}.`, "info");
      } else {
        next.add(shop.id);
        showToast(`Following ${shop.shopName}!`, "success");
      }
      localStorage.setItem("cooksy_followed_shops", JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const handleShareShop = async () => {
    if (!shop) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast(`Link for ${shop.shopName} copied to clipboard.`, "success");
    } catch {
      showToast("Copy the page URL from your browser address bar to share.", "info");
    }
  };

  const handleToggleWishlist = async (variantId: string, productName: string) => {
    if (!token) return;
    setBusyVariantId(variantId);
    try {
      const isSaved = wishlistVariantIds.has(variantId);
      const updated = isSaved
        ? await marketplaceApi.removeFromWishlist(token, variantId)
        : await marketplaceApi.addToWishlist(token, variantId);
      setWishlistVariantIds(new Set(updated.items.map((item) => item.productVariantId)));
      showToast(
        isSaved ? `${productName} removed from wishlist.` : `${productName} saved to wishlist!`,
        isSaved ? "info" : "success",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Wishlist update failed", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleAddToCart = async (
    variantId: string,
    productId: string,
    productName: string,
    availableStock: number,
  ) => {
    if (!token) return;
    const qty = Math.min(qtyByProduct[productId] ?? 1, Math.max(1, availableStock));
    setBusyVariantId(variantId);
    try {
      const updatedCart = await marketplaceApi.addToCart(token, variantId, qty);
      setCart(updatedCart);
      showToast(`Added ${qty} × ${productName} to your cart.`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add to cart", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  const clearProductFilters = () => {
    setSelectedCategory("all");
    setSearch("");
    setSortBy("recommended");
    setAvailability("all");
  };

  const bannerUrl = shop?.coverImageUrl || shop?.storefrontImageUrl;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
      <Navbar
        user={user}
        cartCount={cart?.itemCount ?? 0}
        searchQuery={search}
        onSearchChange={setSearch}
        onSignOut={handleSignOut}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-8 flex-1">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-muted"
        >
          <Link to="/dashboard" className="hover:text-primary transition-colors">
            Home
          </Link>
          <MaterialIcon name="chevron_right" className="h-4 w-4" />
          <Link to="/shops" className="hover:text-primary transition-colors">
            Explore Shops
          </Link>
          <MaterialIcon name="chevron_right" className="h-4 w-4" />
          <span className="font-label text-label-sm text-on-surface" aria-current="page">
            {shop?.shopName ?? "Shop Details"}
          </span>
        </nav>

        {loading && (
          <div className="rounded-xl border border-outline-variant bg-surface-card p-8 text-center">
            <p className="font-body text-body-md text-on-surface-muted">Loading shop details...</p>
          </div>
        )}

        {!loading && error && (
          <section className="rounded-xl border border-error/40 bg-surface-card p-10 text-center flex flex-col items-center gap-4">
            <MaterialIcon name="store_off" className="h-10 w-10 text-error" />
            <h1 className="font-headline text-headline-md text-on-surface">Unable to Load Shop</h1>
            <p className="font-body text-body-md text-on-surface-muted max-w-md">{error}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadShopPage()}
                className="rounded-md bg-primary px-5 py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover"
              >
                Retry
              </button>
              <Link
                to="/shops"
                className="rounded-md border border-outline-variant bg-surface-subtle px-5 py-2.5 font-label text-label-md text-on-surface hover:border-primary"
              >
                Back to Shops
              </Link>
            </div>
          </section>
        )}

        {!loading && !error && shop && (
          <>
            {/* Shop Cover and Information Card */}
            <section aria-label="Shop overview" className="flex flex-col">
              <div className="relative h-56 sm:h-72 lg:h-80 w-full rounded-xl overflow-hidden border border-outline-variant shadow-sm bg-surface-subtle">
                {bannerUrl ? (
                  <img
                    src={bannerUrl}
                    alt={`${shop.shopName} storefront`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-primary-container/70 to-secondary-container/50 text-primary">
                    <MaterialIcon name="storefront" className="h-14 w-14 mb-2" />
                    <span className="font-headline text-title-md">{shop.shopName}</span>
                  </div>
                )}
              </div>

              <div className="relative z-10 -mt-10 sm:-mt-14 mx-2 sm:mx-6 rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
                  <div className="flex items-start gap-4">
                    {shop.logoUrl ? (
                      <img
                        src={shop.logoUrl}
                        alt={`${shop.shopName} logo`}
                        className="h-16 w-16 shrink-0 rounded-full object-cover border border-outline-variant"
                      />
                    ) : (
                      <div
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-headline-md border border-outline-variant"
                        aria-hidden="true"
                      >
                        {getShopInitials(shop.shopName)}
                      </div>
                    )}

                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="font-headline text-headline-md sm:text-headline-lg text-on-surface-card">
                          {shop.shopName}
                        </h1>
                        <span
                          className={`rounded-full px-3 py-1 font-label text-label-sm ${
                            shop.isOpen
                              ? "bg-primary-container text-on-primary-container"
                              : "bg-error-container text-on-error-container"
                          }`}
                        >
                          {shop.isOpen ? "Open Now" : "Closed"}
                        </span>
                      </div>

                      <p className="font-label text-label-md text-on-surface-muted capitalize">
                        {shop.category}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-body text-body-md text-on-surface-muted pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MaterialIcon name="location_on" className="text-primary" />
                          <span>
                            {shop.district}, {shop.state}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MaterialIcon name="schedule" className="text-primary" />
                          <span className="tabular-nums">{shop.operatingHours}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {shop.deliveryAvailable && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary-container/60 px-2.5 py-1 font-label text-label-sm text-on-secondary-container">
                            <MaterialIcon name="local_shipping" className="h-4 w-4" />
                            Delivery Available
                          </span>
                        )}
                        {shop.pickupAvailable && (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2.5 py-1 font-label text-label-sm text-on-surface">
                            <MaterialIcon name="storefront" className="h-4 w-4" />
                            Pickup Available
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Follow & Share */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      aria-pressed={isFollowed}
                      onClick={handleToggleFollow}
                      className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 font-label text-label-md transition-colors ${
                        isFollowed
                          ? "border-primary bg-primary text-on-primary"
                          : "border-primary bg-surface-card text-primary hover:bg-surface-subtle"
                      }`}
                    >
                      <MaterialIcon name={isFollowed ? "check" : "add"} />
                      <span>{isFollowed ? "Following" : "Follow Shop"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareShop()}
                      className="inline-flex items-center gap-2 rounded-md border border-outline-variant bg-surface-subtle px-4 py-2.5 font-label text-label-md text-on-surface hover:border-primary transition-colors"
                    >
                      <MaterialIcon name="share" />
                      <span>Share Shop</span>
                    </button>
                  </div>
                </div>

                {/* 4 Info Cards + Description */}
                <div className="border-t border-outline-variant pt-5 flex flex-col gap-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                        <MaterialIcon name="schedule" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Opening Hours
                        </span>
                        <span className="font-label text-label-md text-on-surface tabular-nums truncate">
                          {shop.operatingHours}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
                        <MaterialIcon name="shopping_bag" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Minimum Order
                        </span>
                        <span className="font-label text-label-md text-on-surface tabular-nums">
                          ₹{shop.minOrderAmount}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-container text-on-accent-container">
                        <MaterialIcon name="delivery_dining" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Delivery Fee
                        </span>
                        <span className="font-label text-label-md text-on-surface tabular-nums">
                          {shop.deliveryFee === 0 ? "Free Delivery" : `₹${shop.deliveryFee}`}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
                        <MaterialIcon name="location_on" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-on-surface-muted">
                          Store Pincode
                        </span>
                        <span className="font-label text-label-md text-on-surface tabular-nums">
                          {shop.pincode}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="font-body text-body-md text-on-surface-muted max-w-3xl text-pretty">
                      {shop.description ||
                        `${shop.shopName} supplies fresh daily groceries and pantry staples from ${shop.district}.`}
                    </p>
                    <button
                      type="button"
                      aria-expanded={showMoreInfo}
                      onClick={() => setShowMoreInfo((prev) => !prev)}
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline shrink-0 self-start sm:self-auto"
                    >
                      <span>{showMoreInfo ? "Hide Details" : "View More"}</span>
                      <MaterialIcon name="expand_more" />
                    </button>
                  </div>

                  {showMoreInfo && (
                    <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 font-body text-body-sm text-on-surface-muted">
                      <div>
                        <span className="font-label text-label-sm text-on-surface block">
                          Store Address
                        </span>
                        <span>
                          {shop.address}, {shop.district}, {shop.state} - {shop.pincode}
                        </span>
                      </div>
                      <div>
                        <span className="font-label text-label-sm text-on-surface block">
                          Store Contact
                        </span>
                        <span>
                          {shop.ownerName} • {shop.phone}
                        </span>
                      </div>
                      <div>
                        <span className="font-label text-label-sm text-on-surface block">
                          Fulfillment Options
                        </span>
                        <span>
                          {shop.deliveryAvailable ? "Home Delivery" : "No Delivery"} •{" "}
                          {shop.pickupAvailable ? "Express Store Pickup" : "No Pickup"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Shop Product Category Pills */}
            {categoryTabs.length > 0 && (
              <section aria-label="Shop product categories" className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md transition-colors ${
                      selectedCategory === "all"
                        ? "bg-primary text-on-primary"
                        : "border border-outline-variant bg-surface-card text-on-surface hover:border-primary"
                    }`}
                  >
                    All Products
                  </button>
                  {categoryTabs.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md transition-colors ${
                        selectedCategory === cat.id
                          ? "bg-primary text-on-primary"
                          : "border border-outline-variant bg-surface-card text-on-surface hover:border-primary"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Product Listing Section */}
            <section aria-label={`Products from ${shop.shopName}`} className="flex flex-col gap-6">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Products from {shop.shopName}
                    </h2>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Handpicked daily groceries stocked at this store.
                    </p>
                  </div>
                  <span className="font-label text-label-md text-on-surface-muted tabular-nums">
                    Showing {filteredProducts.length} product
                    {filteredProducts.length === 1 ? "" : "s"}
                  </span>
                </div>

                {/* Search + Sort + Availability */}
                <div className="rounded-xl border border-outline-variant bg-surface-card p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  <div className="relative md:col-span-6">
                    <MaterialIcon
                      name="search"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={`Search within ${shop.shopName}...`}
                      aria-label={`Search within ${shop.shopName}`}
                      className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2.5 pl-10 pr-4 font-body text-body-md text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label htmlFor="sort-shop-products" className="sr-only">
                      Sort products
                    </label>
                    <select
                      id="sort-shop-products"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortMode)}
                      className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3 py-2.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="recommended">Sort: Recommended</option>
                      <option value="price_asc">Price: Low to High</option>
                      <option value="price_desc">Price: High to Low</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label htmlFor="shop-availability-filter" className="sr-only">
                      Filter by availability
                    </label>
                    <select
                      id="shop-availability-filter"
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value as AvailabilityMode)}
                      className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3 py-2.5 font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="all">Availability: All</option>
                      <option value="in-stock">In Stock Only</option>
                      <option value="out-of-stock">Out of Stock</option>
                    </select>
                  </div>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-xl border border-outline-variant bg-surface-card p-10 text-center flex flex-col items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-on-surface-muted">
                    <MaterialIcon name="inventory_2" className="h-6 w-6" />
                  </div>
                  <h3 className="font-headline text-headline-md text-on-surface-card">
                    No Matching Products
                  </h3>
                  <p className="font-body text-body-md text-on-surface-muted max-w-md">
                    Try another category or clear your search filter to see all products from{" "}
                    {shop.shopName}.
                  </p>
                  <button
                    type="button"
                    onClick={clearProductFilters}
                    className="rounded-md bg-primary px-5 py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors"
                  >
                    Show All Products
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 items-stretch">
                  {filteredProducts.map((product) => {
                    const activeVariantId =
                      selectedVariantByProduct[product.id] ?? product.variants[0]?.id;
                    const activeVariant =
                      product.variants.find((v) => v.id === activeVariantId) ?? product.variants[0];
                    const stock = activeVariant ? stockMap[activeVariant.id] : undefined;
                    const availableStock = stock?.availableStock ?? 0;
                    const canBuy = Boolean(
                      activeVariant &&
                        product.shopIsOpen &&
                        product.isActive &&
                        activeVariant.isActive &&
                        stock?.isAvailable &&
                        availableStock > 0,
                    );
                    const isWishlisted = activeVariant
                      ? wishlistVariantIds.has(activeVariant.id)
                      : false;
                    const qty = Math.min(
                      qtyByProduct[product.id] ?? 1,
                      Math.max(1, availableStock),
                    );
                    const isBusy = Boolean(activeVariant && busyVariantId === activeVariant.id);

                    return (
                      <article
                        key={product.id}
                        className="flex flex-col rounded-xl border border-outline-variant bg-surface-card overflow-hidden shadow-sm h-full"
                      >
                        <div className="relative aspect-[4/3] w-full bg-surface-subtle">
                          <Link
                            to={`/products/${product.id}`}
                            className="block h-full w-full overflow-hidden"
                          >
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className={`h-full w-full object-cover ${
                                  canBuy ? "" : "grayscale opacity-75"
                                }`}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-on-surface-muted">
                                <MaterialIcon name="grocery" className="h-10 w-10" />
                              </div>
                            )}
                          </Link>

                          {activeVariant && (
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Save ${product.name} to wishlist`}
                              onClick={() =>
                                void handleToggleWishlist(activeVariant.id, product.name)
                              }
                              className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition-colors ${
                                isWishlisted
                                  ? "bg-surface-card text-error"
                                  : "bg-surface-card/95 text-on-surface-muted hover:text-error"
                              }`}
                            >
                              <MaterialIcon
                                name="favorite"
                                className={isWishlisted ? "fill-current" : ""}
                              />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col flex-1 justify-between gap-3 p-3.5 sm:p-4">
                          <div className="flex flex-col gap-1.5">
                            <span
                              className={`inline-flex w-fit rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                                canBuy
                                  ? "bg-primary-container text-on-primary-container"
                                  : "bg-error-container text-on-error-container"
                              }`}
                            >
                              {canBuy ? `In Stock (${availableStock})` : "Out of Stock"}
                            </span>

                            <Link
                              to={`/products/${product.id}`}
                              className="font-headline text-label-lg text-on-surface-card hover:text-primary transition-colors line-clamp-1"
                            >
                              {product.name}
                            </Link>

                            <p className="font-body text-body-sm text-on-surface-muted">
                              {activeVariant
                                ? `${activeVariant.name} • ${activeVariant.unit}`
                                : product.categoryName}
                            </p>

                            {product.variants.length > 1 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {product.variants.map((variant) => (
                                  <button
                                    key={variant.id}
                                    type="button"
                                    onClick={() =>
                                      setSelectedVariantByProduct((prev) => ({
                                        ...prev,
                                        [product.id]: variant.id,
                                      }))
                                    }
                                    className={`rounded border px-2 py-0.5 font-label text-label-sm transition-colors ${
                                      variant.id === activeVariant?.id
                                        ? "border-primary bg-primary text-on-primary"
                                        : "border-outline-variant bg-surface-subtle text-on-surface"
                                    }`}
                                  >
                                    {variant.unit}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div
                              className={`font-headline text-label-lg tabular-nums pt-0.5 ${
                                canBuy ? "text-primary" : "text-on-surface-muted"
                              }`}
                            >
                              ₹{activeVariant?.price ?? 0}
                            </div>
                          </div>

                          <div className="flex flex-col gap-2.5 pt-1">
                            <div className="flex items-center justify-between rounded-md border border-outline-variant bg-surface-subtle px-2 py-1">
                              <button
                                type="button"
                                disabled={!canBuy || qty <= 1}
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  setQtyByProduct((prev) => ({
                                    ...prev,
                                    [product.id]: Math.max(1, qty - 1),
                                  }))
                                }
                                className="flex h-7 w-7 items-center justify-center rounded text-on-surface hover:bg-surface-card transition-colors disabled:text-on-surface-muted disabled:cursor-not-allowed"
                              >
                                <MaterialIcon name="remove" />
                              </button>
                              <span className="font-label text-label-md text-on-surface tabular-nums">
                                {canBuy ? qty : 0}
                              </span>
                              <button
                                type="button"
                                disabled={!canBuy || qty >= availableStock}
                                aria-label="Increase quantity"
                                onClick={() =>
                                  setQtyByProduct((prev) => ({
                                    ...prev,
                                    [product.id]: Math.min(availableStock, qty + 1),
                                  }))
                                }
                                className="flex h-7 w-7 items-center justify-center rounded text-on-surface hover:bg-surface-card transition-colors disabled:text-on-surface-muted disabled:cursor-not-allowed"
                              >
                                <MaterialIcon name="add" />
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={!canBuy || isBusy || !activeVariant}
                              onClick={() =>
                                activeVariant &&
                                void handleAddToCart(
                                  activeVariant.id,
                                  product.id,
                                  product.name,
                                  availableStock,
                                )
                              }
                              className="w-full rounded-md bg-primary py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors disabled:bg-surface-subtle disabled:border disabled:border-outline-variant disabled:text-on-surface-muted disabled:cursor-not-allowed"
                            >
                              {isBusy ? "Adding..." : "Add to Cart"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Customer Reviews (Week 4 Feature) */}
            <section
              aria-label="Customer reviews"
              className="rounded-xl border border-outline-variant bg-surface-card p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-md text-on-surface-card">
                    Customer Reviews
                  </h2>
                  <span className="rounded-full bg-surface-subtle border border-outline-variant px-2.5 py-0.5 font-label text-label-sm text-on-surface-muted">
                    Week 4
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface-muted">
                  Verified buyer reviews and ratings for {shop.shopName} will appear here once order
                  reviews launch in Week 4.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-subtle px-4 py-2.5 font-label text-label-md text-on-surface-muted shrink-0">
                <MaterialIcon name="reviews" className="text-accent" />
                <span>Verified Order Reviews Coming Soon</span>
              </div>
            </section>

            {/* Sticky Bottom Cart Summary */}
            {cart && cart.itemCount > 0 && (
              <div className="sticky bottom-4 z-30 rounded-xl border border-primary bg-primary text-on-primary px-5 py-3.5 shadow-lg flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-hover text-on-primary">
                    <MaterialIcon name="shopping_cart" />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg tabular-nums">
                      {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"} in cart
                    </span>
                    <span className="font-body text-body-sm text-primary-container">
                      Shopping at {shop.shopName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-end">
                    <span className="font-body text-body-sm text-primary-container">Subtotal</span>
                    <span className="font-headline text-title-md tabular-nums">
                      ₹{cart.subtotal}
                    </span>
                  </div>
                  <Link
                    to="/cart"
                    className="rounded-md bg-surface-card px-5 py-2.5 font-label text-label-md text-primary hover:bg-surface-subtle transition-colors"
                  >
                    View Cart
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
