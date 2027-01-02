import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { Navbar } from "../components/organisms/Navbar";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { CartDto, InventoryItemDto, ProductDto, ShopDto } from "../types/marketplace";

type InfoTab = "desc" | "details" | "storage";

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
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

export function ProductDetailsPage() {
  const { productId = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [product, setProduct] = useState<ProductDto | null>(null);
  const [shop, setShop] = useState<ShopDto | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductDto[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, InventoryItemDto>>({});
  const [wishlistVariantIds, setWishlistVariantIds] = useState<Set<string>>(new Set());
  const [cart, setCart] = useState<CartDto | null>(null);

  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<InfoTab>("desc");
  const [showCartFeedback, setShowCartFeedback] = useState(false);
  const [showZoom, setShowZoom] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const token = localStorage.getItem("cooksy_access_token") ?? "";

  const loadProductPage = useCallback(async () => {
    const activeToken = localStorage.getItem("cooksy_access_token");
    if (!activeToken) {
      navigate("/login", { replace: true });
      return;
    }
    if (!productId) {
      setError("Invalid product identifier");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setShowCartFeedback(false);
    try {
      const productData = await marketplaceApi.getProductById(productId);
      setProduct(productData);
      setSelectedVariantId(productData.variants[0]?.id ?? "");
      setQuantity(1);

      const [shopData, relatedResult, wishlistData, cartData] = await Promise.all([
        marketplaceApi.getPublicShop(productData.shopId),
        marketplaceApi.searchProducts({ shopId: productData.shopId, limit: 6 }),
        marketplaceApi.getWishlist(activeToken),
        marketplaceApi.getCart(activeToken),
      ]);

      setShop(shopData);
      const others = relatedResult.items.filter((item) => item.id !== productData.id).slice(0, 4);
      setRelatedProducts(others);
      setWishlistVariantIds(new Set(wishlistData.items.map((item) => item.productVariantId)));
      setCart(cartData);

      const variantIds = [
        ...productData.variants.map((v) => v.id),
        ...others.flatMap((rel) => rel.variants.map((v) => v.id)),
      ];
      if (variantIds.length > 0) {
        const stockList = await marketplaceApi.getStockBatch(variantIds);
        const mapped: Record<string, InventoryItemDto> = {};
        for (const item of stockList) {
          mapped[item.productVariantId] = item;
        }
        setStockMap(mapped);
      } else {
        setStockMap({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load product details");
    } finally {
      setLoading(false);
    }
  }, [navigate, productId]);

  useEffect(() => {
    void loadProductPage();
  }, [loadProductPage]);

  const selectedVariant =
    product?.variants.find((v) => v.id === selectedVariantId) ?? product?.variants[0];
  const selectedStock = selectedVariant ? stockMap[selectedVariant.id] : undefined;
  const availableStock = selectedStock?.availableStock ?? 0;
  const canBuy = Boolean(
    product &&
      selectedVariant &&
      product.shopIsOpen &&
      product.isActive &&
      selectedVariant.isActive &&
      selectedStock?.isAvailable &&
      availableStock > 0,
  );
  const isWishlisted = selectedVariant ? wishlistVariantIds.has(selectedVariant.id) : false;

  const handleToggleWishlist = async (variantId: string, itemName: string) => {
    if (!token) return;
    setBusyAction(true);
    try {
      const saved = wishlistVariantIds.has(variantId);
      const updated = saved
        ? await marketplaceApi.removeFromWishlist(token, variantId)
        : await marketplaceApi.addToWishlist(token, variantId);
      setWishlistVariantIds(new Set(updated.items.map((item) => item.productVariantId)));
      showToast(
        saved ? `${itemName} removed from wishlist.` : `${itemName} saved to wishlist!`,
        saved ? "info" : "success",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Wishlist update failed", "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddToCart = async (
    variantId: string,
    qty: number,
    itemName: string,
    goCart = false,
  ) => {
    if (!token) return;
    setBusyAction(true);
    try {
      const updatedCart = await marketplaceApi.addToCart(token, variantId, qty);
      setCart(updatedCart);
      setShowCartFeedback(true);
      showToast(`Added ${qty} × ${itemName} to your cart.`, "success");
      if (goCart) {
        navigate("/cart");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add to cart", "error");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
      <Navbar user={user} cartCount={cart?.itemCount ?? 0} onSignOut={handleSignOut} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-8 flex-1">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-on-surface-muted"
        >
          <Link to="/dashboard" className="hover:text-primary transition-colors">
            Home
          </Link>
          <MaterialIcon name="chevron_right" className="h-4 w-4" />
          <Link to="/shops" className="hover:text-primary transition-colors">
            Explore Shops
          </Link>
          {product && (
            <>
              <MaterialIcon name="chevron_right" className="h-4 w-4" />
              <Link
                to={`/shops/${product.shopId}`}
                className="hover:text-primary transition-colors"
              >
                {product.shopName}
              </Link>
              <MaterialIcon name="chevron_right" className="h-4 w-4" />
              <span className="text-on-surface-muted">{product.categoryName}</span>
              <MaterialIcon name="chevron_right" className="h-4 w-4" />
              <span className="font-label text-label-sm text-on-surface" aria-current="page">
                {product.name}
              </span>
            </>
          )}
        </nav>

        {loading && (
          <div className="rounded-xl border border-outline-variant bg-surface-card p-8 text-center">
            <p className="font-body text-body-md text-on-surface-muted">
              Loading product details...
            </p>
          </div>
        )}

        {!loading && error && (
          <section className="rounded-xl border border-error/40 bg-surface-card p-10 text-center flex flex-col items-center gap-4">
            <MaterialIcon name="inventory_2" className="h-10 w-10 text-error" />
            <h1 className="font-headline text-headline-md text-on-surface">
              Unable to Load Product
            </h1>
            <p className="font-body text-body-md text-on-surface-muted max-w-md">{error}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadProductPage()}
                className="rounded-md bg-primary px-5 py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover"
              >
                Retry
              </button>
              <Link
                to="/shops"
                className="rounded-md border border-outline-variant bg-surface-subtle px-5 py-2.5 font-label text-label-md text-on-surface hover:border-primary"
              >
                Explore Shops
              </Link>
            </div>
          </section>
        )}

        {!loading && !error && product && (
          <>
            {/* Product Details Main 2-Column Section */}
            <section
              aria-label="Product details"
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left: Product Image */}
              <div className="lg:col-span-6 flex flex-col gap-4">
                <div className="relative rounded-xl border border-outline-variant bg-surface-card p-4 shadow-sm">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-subtle">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-on-surface-muted">
                        <MaterialIcon name="grocery" className="h-14 w-14" />
                      </div>
                    )}

                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-secondary-container px-3 py-1 font-label text-label-sm text-on-secondary-container">
                      <MaterialIcon name="eco" className="h-4 w-4" />
                      <span>Fresh Pick</span>
                    </span>

                    <div className="absolute top-3 right-3 flex items-center gap-2">
                      {selectedVariant && (
                        <button
                          type="button"
                          disabled={busyAction}
                          aria-label={`Save ${product.name} to wishlist`}
                          onClick={() =>
                            void handleToggleWishlist(selectedVariant.id, product.name)
                          }
                          className={`flex h-9 w-9 items-center justify-center rounded-full border border-outline-variant transition-colors ${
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

                      {product.imageUrl && (
                        <button
                          type="button"
                          aria-label="Zoom product image"
                          onClick={() => setShowZoom(true)}
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-card/95 border border-outline-variant text-on-surface-muted hover:text-primary transition-colors"
                        >
                          <MaterialIcon name="zoom_in" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Product Info */}
              <div className="lg:col-span-6 rounded-xl border border-outline-variant bg-surface-card p-6 sm:p-8 shadow-sm flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex w-fit rounded-full bg-surface-subtle px-3 py-1 font-label text-label-sm text-on-surface-muted">
                      {product.categoryName}
                    </span>
                    <span
                      className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-sm ${
                        canBuy
                          ? "bg-primary-container text-on-primary-container"
                          : "bg-error-container text-on-error-container"
                      }`}
                    >
                      {canBuy
                        ? `In Stock (${availableStock})`
                        : product.shopIsOpen
                          ? "Out of Stock"
                          : "Shop Closed"}
                    </span>
                  </div>

                  <h1 className="font-headline text-headline-lg text-on-surface-card">
                    {product.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-md text-on-surface-muted">
                    <span>
                      Sold by{" "}
                      <Link
                        to={`/shops/${product.shopId}`}
                        className="font-label text-label-md text-primary hover:underline"
                      >
                        {product.shopName}
                      </Link>
                    </span>
                  </div>
                </div>

                {/* Price & Unit */}
                <div className="flex items-baseline gap-2 border-y border-outline-variant py-4">
                  <span className="font-headline text-display-lg text-primary tabular-nums">
                    ₹{selectedVariant?.price ?? 0}
                  </span>
                  <span className="font-body text-body-lg text-on-surface-muted">
                    / {selectedVariant?.unit ?? "unit"}
                  </span>
                </div>

                <p className="font-body text-body-lg text-on-surface-muted text-pretty">
                  {product.description ||
                    `Freshly stocked ${product.name} from ${product.shopName} for your daily kitchen needs.`}
                </p>

                {/* Pack Size Selection */}
                {product.variants.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-on-surface">
                      Select Pack Size
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {product.variants.map((variant) => {
                        const active = variant.id === selectedVariant?.id;
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => {
                              setSelectedVariantId(variant.id);
                              setQuantity(1);
                            }}
                            className={`rounded-md px-4 py-2 font-label text-label-md transition-colors ${
                              active
                                ? "border-2 border-primary bg-primary-container/40 text-on-primary-container"
                                : "border border-outline-variant bg-surface-subtle text-on-surface hover:border-primary"
                            }`}
                          >
                            {variant.name} ({variant.unit}) — ₹{variant.price}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quantity + Actions */}
                <div className="flex flex-col gap-3 pt-1">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-label text-label-md text-on-surface">Quantity</span>
                    <div className="flex items-center rounded-md border border-outline-variant bg-surface-subtle p-1">
                      <button
                        type="button"
                        disabled={!canBuy || quantity <= 1}
                        aria-label="Decrease quantity"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-10 w-10 items-center justify-center rounded text-on-surface hover:bg-surface-card transition-colors disabled:text-on-surface-muted disabled:cursor-not-allowed"
                      >
                        <MaterialIcon name="remove" />
                      </button>
                      <span className="w-10 text-center font-label text-label-lg text-on-surface tabular-nums">
                        {canBuy ? quantity : 0}
                      </span>
                      <button
                        type="button"
                        disabled={!canBuy || quantity >= availableStock}
                        aria-label="Increase quantity"
                        onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                        className="flex h-10 w-10 items-center justify-center rounded text-on-surface hover:bg-surface-card transition-colors disabled:text-on-surface-muted disabled:cursor-not-allowed"
                      >
                        <MaterialIcon name="add" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      disabled={!canBuy || busyAction || !selectedVariant}
                      onClick={() =>
                        selectedVariant &&
                        void handleAddToCart(selectedVariant.id, quantity, product.name, false)
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-md bg-primary py-3.5 px-5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors disabled:bg-surface-subtle disabled:border disabled:border-outline-variant disabled:text-on-surface-muted disabled:cursor-not-allowed"
                    >
                      <MaterialIcon name="shopping_cart" />
                      <span>{busyAction ? "Adding..." : "Add to Cart"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!canBuy || busyAction || !selectedVariant}
                      onClick={() =>
                        selectedVariant &&
                        void handleAddToCart(selectedVariant.id, quantity, product.name, true)
                      }
                      className="inline-flex items-center justify-center gap-2 rounded-md border border-primary bg-surface-card py-3.5 px-5 font-label text-label-lg text-primary hover:bg-surface-subtle transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span>Buy Now</span>
                    </button>
                  </div>
                </div>

                {/* Inline Cart Feedback */}
                {showCartFeedback && cart && (
                  <div className="rounded-lg border border-primary bg-primary-container/50 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-on-primary-container">
                      <MaterialIcon name="check_circle" className="text-primary" />
                      <div className="flex flex-col">
                        <span className="font-label text-label-md">Added to your cart</span>
                        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                          {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"} • ₹{cart.subtotal}{" "}
                          subtotal
                        </span>
                      </div>
                    </div>
                    <Link
                      to="/cart"
                      className="font-label text-label-md text-primary hover:underline shrink-0"
                    >
                      View Cart
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* Seller / Shop Information Card */}
            <section
              aria-label="Seller information"
              className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="flex items-start sm:items-center gap-4">
                {shop?.logoUrl ? (
                  <img
                    src={shop.logoUrl}
                    alt={`${shop.shopName} logo`}
                    className="h-14 w-14 shrink-0 rounded-full object-cover border border-outline-variant"
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-title-md border border-outline-variant"
                    aria-hidden="true"
                  >
                    {getShopInitials(shop?.shopName ?? product.shopName)}
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-title-md text-on-surface-card">
                      {shop?.shopName ?? product.shopName}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                        (shop?.isOpen ?? product.shopIsOpen)
                          ? "bg-primary-container text-on-primary-container"
                          : "bg-error-container text-on-error-container"
                      }`}
                    >
                      {(shop?.isOpen ?? product.shopIsOpen) ? "Open Now" : "Closed"}
                    </span>
                    <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-label text-label-sm text-on-surface-muted">
                      Independent Vendor
                    </span>
                  </div>

                  <p className="font-body text-body-sm text-on-surface-muted">
                    {shop?.category ?? product.categoryName} • Sold &amp; fulfilled by{" "}
                    {shop?.shopName ?? product.shopName} on Cooksy
                  </p>

                  {shop && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-on-surface-muted pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <MaterialIcon name="location_on" className="text-primary h-4 w-4" />
                        <span>
                          {shop.district}, {shop.state}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MaterialIcon name="schedule" className="text-primary h-4 w-4" />
                        <span className="tabular-nums">{shop.operatingHours}</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <Link
                to={`/shops/${product.shopId}`}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-primary bg-surface-card px-5 py-2.5 font-label text-label-md text-primary hover:bg-surface-subtle transition-colors shrink-0"
              >
                <span>Visit Shop</span>
                <MaterialIcon name="arrow_forward" />
              </Link>
            </section>

            {/* Product Information Tabs */}
            <section
              aria-label="Product information tabs"
              className="rounded-xl border border-outline-variant bg-surface-card p-6 sm:p-8 shadow-sm flex flex-col gap-5"
            >
              <div
                role="tablist"
                aria-label="Product information"
                className="flex items-center gap-2 overflow-x-auto border-b border-outline-variant pb-3"
              >
                {(
                  [
                    { id: "desc", label: "Description" },
                    { id: "details", label: "Product Details" },
                    { id: "storage", label: "Storage & Handling" },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md transition-colors ${
                        active
                          ? "bg-primary text-on-primary"
                          : "border border-outline-variant bg-surface-subtle text-on-surface hover:border-primary"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {activeTab === "desc" && (
                <div className="flex flex-col gap-3 font-body text-body-md text-on-surface-muted max-w-3xl">
                  <p className="text-pretty">
                    {product.description ||
                      `${product.name} supplied directly by ${product.shopName} under ${product.categoryName}.`}
                  </p>
                  <p className="text-pretty">
                    Available in {product.variants.map((v) => `${v.name} (${v.unit})`).join(", ")}.
                  </p>
                </div>
              )}

              {activeTab === "details" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="rounded-lg bg-surface-subtle p-3.5 border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-muted block">
                      Product Name
                    </span>
                    <span className="font-label text-label-md text-on-surface">{product.name}</span>
                  </div>
                  <div className="rounded-lg bg-surface-subtle p-3.5 border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-muted block">
                      Category
                    </span>
                    <span className="font-label text-label-md text-on-surface">
                      {product.categoryName}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface-subtle p-3.5 border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-muted block">
                      Selected Unit &amp; SKU
                    </span>
                    <span className="font-label text-label-md text-on-surface">
                      {selectedVariant
                        ? `${selectedVariant.unit} (${selectedVariant.sku})`
                        : "Standard"}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface-subtle p-3.5 border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-muted block">
                      Seller
                    </span>
                    <span className="font-label text-label-md text-on-surface">
                      {product.shopName}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface-subtle p-3.5 border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-muted block">
                      Availability
                    </span>
                    <span
                      className={`font-label text-label-md ${
                        canBuy ? "text-primary" : "text-error"
                      }`}
                    >
                      {canBuy ? `In Stock (${availableStock})` : "Out of Stock"}
                    </span>
                  </div>
                </div>
              )}

              {activeTab === "storage" && (
                <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3">
                  <MaterialIcon name="info" className="text-on-surface-muted shrink-0" />
                  <p className="font-body text-body-md text-on-surface-muted">
                    Store fresh groceries according to pack instructions and inspect upon delivery.
                  </p>
                </div>
              )}
            </section>

            {/* Customer Reviews (Week 4 Feature) */}
            <section
              aria-label="Product reviews"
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
                <p className="font-body text-body-sm text-on-surface-muted">
                  Verified buyer badges and ratings will appear on completed Cooksy orders in Week
                  4.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-subtle px-4 py-2.5 font-label text-label-md text-on-surface-muted shrink-0">
                <MaterialIcon name="reviews" className="text-accent" />
                <span>Product Reviews Coming Soon</span>
              </div>
            </section>

            {/* Related Products from Same Shop */}
            {relatedProducts.length > 0 && (
              <section
                aria-label={`Related products from ${product.shopName}`}
                className="flex flex-col gap-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">
                      You May Also Like
                    </h2>
                    <p className="font-body text-body-md text-on-surface-muted">
                      More groceries from {product.shopName}
                    </p>
                  </div>
                  <Link
                    to={`/shops/${product.shopId}`}
                    className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline shrink-0"
                  >
                    <span>View All Products</span>
                    <MaterialIcon name="arrow_forward" />
                  </Link>
                </div>

                <div className="flex lg:grid lg:grid-cols-4 gap-4 sm:gap-6 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0 items-stretch">
                  {relatedProducts.map((rel) => {
                    const relVariant = rel.variants[0];
                    const relStock = relVariant ? stockMap[relVariant.id] : undefined;
                    const relCanBuy = Boolean(
                      relVariant &&
                        rel.shopIsOpen &&
                        rel.isActive &&
                        relVariant.isActive &&
                        relStock?.isAvailable &&
                        relStock.availableStock > 0,
                    );
                    const relWish = relVariant ? wishlistVariantIds.has(relVariant.id) : false;

                    return (
                      <article
                        key={rel.id}
                        className="w-56 sm:w-64 lg:w-auto shrink-0 flex flex-col rounded-xl border border-outline-variant bg-surface-card overflow-hidden shadow-sm h-full"
                      >
                        <div className="relative aspect-[4/3] w-full bg-surface-subtle">
                          <Link to={`/products/${rel.id}`} className="block h-full w-full">
                            {rel.imageUrl ? (
                              <img
                                src={rel.imageUrl}
                                alt={rel.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-on-surface-muted">
                                <MaterialIcon name="grocery" className="h-10 w-10" />
                              </div>
                            )}
                          </Link>
                          {relVariant && (
                            <button
                              type="button"
                              aria-label={`Save ${rel.name} to wishlist`}
                              onClick={() => void handleToggleWishlist(relVariant.id, rel.name)}
                              className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition-colors ${
                                relWish
                                  ? "bg-surface-card text-error"
                                  : "bg-surface-card/95 text-on-surface-muted hover:text-error"
                              }`}
                            >
                              <MaterialIcon
                                name="favorite"
                                className={relWish ? "fill-current" : ""}
                              />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col flex-1 justify-between gap-3 p-4">
                          <div className="flex flex-col gap-1">
                            <Link
                              to={`/products/${rel.id}`}
                              className="font-headline text-label-lg text-on-surface-card hover:text-primary transition-colors line-clamp-1"
                            >
                              {rel.name}
                            </Link>
                            <p className="font-body text-body-sm text-on-surface-muted">
                              {relVariant ? relVariant.unit : rel.categoryName}
                            </p>
                            <div className="font-headline text-label-lg text-primary tabular-nums">
                              ₹{relVariant?.price ?? 0}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!relCanBuy || !relVariant || busyAction}
                            onClick={() =>
                              relVariant && void handleAddToCart(relVariant.id, 1, rel.name, false)
                            }
                            className="w-full rounded-md bg-primary py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors disabled:bg-surface-subtle disabled:text-on-surface-muted disabled:cursor-not-allowed"
                          >
                            {relCanBuy ? "Add to Cart" : "Out of Stock"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Zoom Lightbox Modal */}
      {showZoom && product?.imageUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close zoomed preview"
            onClick={() => setShowZoom(false)}
            className="absolute inset-0 bg-black/75 cursor-default"
          />
          <div className="relative z-10 max-w-3xl w-full rounded-xl bg-surface-card p-3 shadow-2xl border border-outline-variant">
            <button
              type="button"
              aria-label="Close preview"
              onClick={() => setShowZoom(false)}
              className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full bg-surface-card text-on-surface shadow-md hover:bg-surface-subtle"
            >
              <MaterialIcon name="close" />
            </button>
            <img
              src={product.imageUrl}
              alt={product.name}
              className="max-h-[80vh] w-full rounded-lg object-contain bg-surface-subtle"
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
