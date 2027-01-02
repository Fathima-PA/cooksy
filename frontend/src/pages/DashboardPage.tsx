import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { Navbar } from "../components/organisms/Navbar";
import { DashboardTemplate } from "../components/templates/DashboardTemplate";
import { PORTAL_CONFIG } from "../config/portal-config";
import { useToast } from "../context/ToastContext";
import type { PaginationMeta, PublicUser } from "../types/identity";
import type { CategoryDto, InventoryItemDto, ProductDto, ShopDto } from "../types/marketplace";

const HERO_IMAGE_URL = "/images/home-hero.jpg";
const AI_MEAL_IMAGE_URL = "/images/ai-recipe-bowl.jpg";

const CATEGORY_IMAGE_BY_SLUG: Record<string, string> = {
  "fruits-vegetables": "/images/cat-fruits-vegetables.jpg",
  "dairy-bakery": "/images/cat-dairy-bakery.jpg",
  "grains-staples": "/images/cat-grains-staples.jpg",
  "organic-produce": "/images/cat-organic-produce.jpg",
  "snacks-beverages": "/images/cat-snacks-beverages.jpg",
  "meat-seafood": "/images/cat-meat-seafood.jpg",
  vegetables: "/images/cat-fruits-vegetables.jpg",
  fruits: "/images/cat-fruits-vegetables.jpg",
  dairy: "/images/cat-dairy-bakery.jpg",
  bakery: "/images/cat-dairy-bakery.jpg",
  meat: "/images/cat-meat-seafood.jpg",
  seafood: "/images/cat-meat-seafood.jpg",
  beverages: "/images/cat-snacks-beverages.jpg",
  snacks: "/images/cat-snacks-beverages.jpg",
};

const COMMUNITY_POSTS = [
  {
    id: "biryani",
    author: "Ananya Nair",
    initials: "AN",
    avatarClass: "bg-secondary-container text-on-secondary-container",
    timeAgo: "2 hours ago",
    tag: "Vegetable Biryani",
    tagClass: "bg-secondary-container text-on-secondary-container",
    caption: '"My homemade vegetable biryani!"',
    initialLikes: 142,
    comments: 18,
    imageUrl: "/images/community-biryani.jpg",
  },
  {
    id: "smoothie",
    author: "Rohan Menon",
    initials: "RM",
    avatarClass: "bg-primary-container text-on-primary-container",
    timeAgo: "5 hours ago",
    tag: "Smoothie Bowl",
    tagClass: "bg-primary-container text-on-primary-container",
    caption: '"Healthy breakfast bowl for a fresh start."',
    initialLikes: 98,
    comments: 12,
    imageUrl: "/images/community-smoothie.jpg",
  },
  {
    id: "cake",
    author: "Meera Krishnan",
    initials: "MK",
    avatarClass: "bg-accent-container text-on-accent-container",
    timeAgo: "Yesterday",
    tag: "Chocolate Cake",
    tagClass: "bg-accent-container text-on-accent-container",
    caption: '"Homemade chocolate cake."',
    initialLikes: 214,
    comments: 31,
    imageUrl: "/images/community-cake.jpg",
  },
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

function getCategoryImage(category: CategoryDto): string | undefined {
  if (category.imageUrl) return category.imageUrl;
  const slugKey = category.slug.toLowerCase();
  if (CATEGORY_IMAGE_BY_SLUG[slugKey]) return CATEGORY_IMAGE_BY_SLUG[slugKey];
  const matchedKey = Object.keys(CATEGORY_IMAGE_BY_SLUG).find((key) =>
    category.name.toLowerCase().includes(key.replace(/-/g, " ")),
  );
  return matchedKey ? CATEGORY_IMAGE_BY_SLUG[matchedKey] : undefined;
}

function getShopInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function DashboardPage() {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const [user, setUser] = useState<PublicUser | null>(() => readStoredUser());

  const [shops, setShops] = useState<ShopDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [stockMap, setStockMap] = useState<Record<string, InventoryItemDto>>({});
  const [selectedVariantByProduct, setSelectedVariantByProduct] = useState<Record<string, string>>(
    {},
  );
  const [wishlistVariantIds, setWishlistVariantIds] = useState<Set<string>>(new Set());
  const [cartCount, setCartCount] = useState(0);

  // Live Week 2 filters
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedShopId, setSelectedShopId] = useState(() => searchParams.get("shopId") ?? "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc">("newest");
  const [page, setPage] = useState(1);

  // AI / Community / Newsletter interactive preview states
  const [ingredientsInput, setIngredientsInput] = useState("");
  const [aiPreviewNote, setAiPreviewNote] = useState("");
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterNote, setNewsletterNote] = useState("");

  const [loading, setLoading] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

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

  useEffect(() => {
    if (routeLocation.hash) {
      const target = document.getElementById(routeLocation.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [routeLocation.hash]);

  useEffect(() => {
    const urlShopId = searchParams.get("shopId");
    if (urlShopId !== null) {
      setPage(1);
      setSelectedShopId(urlShopId);
    }
  }, [searchParams]);

  const loadInitialMeta = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "CUSTOMER") return;

    try {
      const [shopsRes, cats, cart, wishlist] = await Promise.all([
        marketplaceApi.listPublicShops({ page: 1, limit: 12 }),
        marketplaceApi.listCategories(),
        marketplaceApi.getCart(token),
        marketplaceApi.getWishlist(token),
      ]);
      setShops(shopsRes.items);
      setCategories(cats);
      setCartCount(cart.itemCount);
      setWishlistVariantIds(new Set(wishlist.items.map((item) => item.productVariantId)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load marketplace data", "error");
    }
  }, [showToast, user]);

  const fetchProducts = useCallback(async () => {
    if (!user || user.role !== "CUSTOMER") return;

    setLoading(true);
    try {
      const res = await marketplaceApi.searchProducts({
        page,
        limit: 10,
        search: search.trim() || undefined,
        categoryId: selectedCategoryId || undefined,
        shopId: selectedShopId || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sortBy,
      });

      setProducts(res.items);
      setPagination(res.pagination);

      const defaultVariants: Record<string, string> = {};
      const variantIds: string[] = [];
      for (const prod of res.items) {
        if (prod.variants.length > 0) {
          defaultVariants[prod.id] = prod.variants[0].id;
          for (const v of prod.variants) {
            variantIds.push(v.id);
          }
        }
      }
      setSelectedVariantByProduct((prev) => ({ ...defaultVariants, ...prev }));

      if (variantIds.length > 0) {
        const stocks = await marketplaceApi.getStockBatch(variantIds);
        const nextStockMap: Record<string, InventoryItemDto> = {};
        for (const s of stocks) {
          nextStockMap[s.productVariantId] = s;
        }
        setStockMap(nextStockMap);
      } else {
        setStockMap({});
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to search products", "error");
    } finally {
      setLoading(false);
    }
  }, [
    maxPrice,
    minPrice,
    page,
    search,
    selectedCategoryId,
    selectedShopId,
    showToast,
    sortBy,
    user,
  ]);

  useEffect(() => {
    void loadInitialMeta();
  }, [loadInitialMeta]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const handleSignOut = () => {
    const targetLogin =
      user && user.role !== "ADMIN" ? PORTAL_CONFIG[user.role].loginPath : "/login";
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    setUser(null);
    navigate(targetLogin);
  };

  const handleAddToCart = async (variantId: string, productName: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setBusyVariantId(variantId);
    try {
      const updatedCart = await marketplaceApi.addToCart(token, variantId, 1);
      setCartCount(updatedCart.itemCount);
      showToast(`Added "${productName}" to your cart!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add item to cart", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleToggleWishlist = async (variantId: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setBusyVariantId(variantId);
    try {
      const isSaved = wishlistVariantIds.has(variantId);
      const updated = isSaved
        ? await marketplaceApi.removeFromWishlist(token, variantId)
        : await marketplaceApi.addToWishlist(token, variantId);
      setWishlistVariantIds(new Set(updated.items.map((item) => item.productVariantId)));
      showToast(
        isSaved ? "Removed from wishlist." : "Saved to wishlist!",
        isSaved ? "info" : "success",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update wishlist", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleAiPreview = () => {
    const items = ingredientsInput.trim();
    const note = items
      ? `AI Recipe Service launches in Week 4! We will generate recipes using "${items}" and match missing ingredients with nearby shops.`
      : "AI Recipe Service launches in Week 4! Enter ingredients like tomato, onion, and potato to preview.";
    setAiPreviewNote(note);
    showToast("AI Recipe Assistant launches in Week 4!", "info");
  };

  const handleNewsletterSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!newsletterEmail.trim()) return;
    const msg = `Thanks for joining Cooksy, ${newsletterEmail.trim()}!`;
    setNewsletterNote(msg);
    showToast(msg);
    setNewsletterEmail("");
  };

  const scrollToProducts = () => {
    const el = document.getElementById("products");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  if (!user) return null;

  if (user.role === "DELIVERY_PARTNER") {
    return (
      <DashboardTemplate
        title={`Welcome, ${user.fullName}!`}
        subtitle="Delivery Partner Portal — Delivery assignments and live tracking arrive in Week 3."
        user={user}
        onSignOut={handleSignOut}
      >
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-6 flex items-center justify-between">
          <div>
            <Badge tone="primary">{user.role}</Badge>
            <p className="font-body text-body-md text-on-surface-muted mt-2">
              Your account ({user.email}) is verified and ready for Week 3 Delivery Service.
            </p>
          </div>
          <Button variant="secondary" fullWidth={false} onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
      </DashboardTemplate>
    );
  }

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
        onSignOut={handleSignOut}
      />

      <main id="top" className="flex flex-col gap-16 pb-16">
        {/* HERO SECTION */}
        <section aria-label="Welcome to Cooksy" className="bg-surface pt-8 sm:pt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 flex flex-col items-start gap-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-secondary-container px-3.5 py-1.5 text-on-secondary-container">
                <MaterialIcon name="eco" />
                <span className="font-label text-label-sm">
                  Welcome back, {user.fullName.split(" ")[0]} • Your everyday food companion.
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-primary">
                Fresh Ingredients. Better Meals. Happier You.
              </h1>

              <p className="font-body text-body-lg text-on-surface-muted max-w-prose">
                Discover fresh groceries from nearby shops, explore delicious recipes with AI and
                connect with a community that loves food.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#products"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 text-on-primary shadow-sm transition-colors duration-state-change hover:bg-primary-hover"
                >
                  <MaterialIcon name="shopping_bag" />
                  <span className="font-label text-label-lg">Shop Groceries</span>
                </a>

                <a
                  href="#ai-recipes"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-primary bg-surface-card px-6 py-3.5 text-primary transition-colors duration-state-change hover:bg-surface-subtle"
                >
                  <MaterialIcon name="auto_awesome" />
                  <span className="font-label text-label-lg">Explore AI Recipes</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-card shadow-lg">
                <img
                  src={HERO_IMAGE_URL}
                  alt="Fresh organic vegetables, ripe mangoes, artisan bread, and prepared meal bowl on a sunlit wooden counter"
                  className="w-full h-72 sm:h-96 lg:h-[420px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SHOP BY CATEGORY */}
        <section
          aria-label="Shop by Category"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col gap-6"
        >
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-lg text-on-surface">Shop by Category</h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Everything you need for your kitchen, all in one place.
            </p>
          </div>

          <div className="grid grid-flow-col auto-cols-[136px] lg:grid-flow-row lg:grid-cols-6 gap-4 overflow-x-auto pb-2 lg:pb-0">
            {categories.map((cat) => {
              const imgUrl = getCategoryImage(cat);
              const isActive = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setSelectedCategoryId(isActive ? "" : cat.id);
                    scrollToProducts();
                  }}
                  className={`group flex flex-col items-center gap-3 rounded-lg border p-4 text-center transition-colors duration-state-change hover:border-primary hover:shadow-sm ${
                    isActive
                      ? "border-primary bg-primary-container/25"
                      : "border-outline-variant bg-surface-card"
                  }`}
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={cat.name}
                      className="h-20 w-20 rounded-full object-cover border border-outline-variant"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-full bg-surface-subtle border border-outline-variant flex items-center justify-center text-primary">
                      <MaterialIcon name="category" className="h-8 w-8" />
                    </div>
                  )}
                  <span
                    className={`font-label text-label-md ${
                      isActive ? "text-primary" : "text-on-surface group-hover:text-primary"
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* SHOPS NEAR YOU */}
        <section
          id="shops"
          aria-label="Shops Near You"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg text-on-surface">Shops Near You</h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Discover trusted grocery shops around your location.
              </p>
            </div>
            {selectedShopId ? (
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedShopId("");
                }}
                className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:text-primary-hover hover:underline"
              >
                <span>Show All Shops</span>
                <MaterialIcon name="arrow_forward" />
              </button>
            ) : (
              <Link
                to="/shops"
                className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:text-primary-hover hover:underline"
              >
                <span>View All Shops</span>
                <MaterialIcon name="arrow_forward" />
              </Link>
            )}
          </div>

          {shops.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-card p-8 text-center">
              <p className="font-body text-body-md text-on-surface-muted">
                No approved shops yet. Register a Shopkeeper account and approve it in{" "}
                <Link to="/admin/shops" className="text-primary font-medium hover:underline">
                  Admin Console
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {shops.map((shop) => {
                const isSelected = selectedShopId === shop.id;
                const shopBanner = shop.coverImageUrl || shop.storefrontImageUrl || shop.logoUrl;
                return (
                  <article
                    key={shop.id}
                    className={`flex flex-col rounded-xl border bg-surface-card overflow-hidden shadow-sm h-full transition-colors ${
                      isSelected
                        ? "border-primary ring-2 ring-primary/20"
                        : "border-outline-variant"
                    }`}
                  >
                    <div className="relative h-44 w-full bg-surface-subtle">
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
                        Local Vendor
                      </span>
                      <span
                        className={`absolute top-3 right-3 rounded-full px-2.5 py-1 font-label text-label-sm ${
                          shop.isOpen
                            ? "bg-primary-container text-on-primary-container"
                            : "bg-surface-card/95 text-on-surface-muted border border-outline-variant"
                        }`}
                      >
                        {shop.isOpen ? "Open" : "Closed"}
                      </span>
                    </div>

                    <div className="flex flex-col flex-1 justify-between gap-4 p-5">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-title-md"
                            aria-hidden="true"
                          >
                            {getShopInitials(shop.shopName)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <h3 className="font-headline text-title-md text-on-surface-card truncate">
                              {shop.shopName}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-on-surface-muted">
                              <span className="inline-flex items-center gap-0.5 text-on-surface font-medium">
                                <MaterialIcon name="star" className="text-accent h-4 w-4" />
                                <span>{shop.district}</span>
                              </span>
                              <span>•</span>
                              <span>{shop.operatingHours}</span>
                            </div>
                          </div>
                        </div>

                        <p className="font-body text-body-md text-on-surface-muted line-clamp-2">
                          {shop.description || `${shop.address}, ${shop.district}`}
                        </p>

                        <p className="font-label text-label-sm text-on-surface-muted">
                          Min ₹{shop.minOrderAmount} • Delivery Fee ₹{shop.deliveryFee}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPage(1);
                          setSelectedShopId(isSelected ? "" : shop.id);
                          scrollToProducts();
                        }}
                        className={`w-full rounded-md border py-2.5 font-label text-label-lg transition-colors ${
                          isSelected
                            ? "border-primary bg-primary text-on-primary"
                            : "border-primary bg-surface-card text-primary hover:bg-primary hover:text-on-primary"
                        }`}
                      >
                        {isSelected ? "Showing Shop Products" : "Visit Shop"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* POPULAR PRODUCTS */}
        <section
          id="products"
          aria-label="Popular Products"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg text-on-surface">Popular Products</h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Fresh picks loved by our customers.
              </p>
            </div>
            {(search || selectedCategoryId || selectedShopId || minPrice || maxPrice) && (
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSearch("");
                  setSelectedCategoryId("");
                  setSelectedShopId("");
                  setMinPrice("");
                  setMaxPrice("");
                  setSortBy("newest");
                }}
                className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:text-primary-hover hover:underline"
              >
                <span>Clear All Filters</span>
                <MaterialIcon name="arrow_forward" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSelectedCategoryId("");
              }}
              className={`rounded-full px-4 py-2 font-label text-label-md transition-colors ${
                selectedCategoryId === ""
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant bg-surface-card text-on-surface-muted hover:border-primary hover:text-primary"
              }`}
            >
              All
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setSelectedCategoryId(cat.id);
                  }}
                  className={`rounded-full px-4 py-2 font-label text-label-md transition-colors ${
                    active
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-card text-on-surface-muted hover:border-primary hover:text-primary"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Search, Price Filter & Sort Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 rounded-xl border border-outline-variant bg-surface-card p-3.5 shadow-sm">
            <div className="sm:col-span-2 relative flex items-center">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute left-3.5 text-on-surface-muted"
              />
              <input
                type="text"
                placeholder="Search products (tomato, milk, mango)..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2 pl-10 pr-3 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none"
              />
            </div>

            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => {
                setPage(1);
                setMinPrice(e.target.value);
              }}
              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-body text-body-md focus:bg-surface-card focus:border-primary focus:outline-none"
            />

            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => {
                setPage(1);
                setMaxPrice(e.target.value);
              }}
              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-body text-body-md focus:bg-surface-card focus:border-primary focus:outline-none"
            />

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => {
                setPage(1);
                setSortBy(e.target.value as "newest" | "price_asc" | "price_desc");
              }}
              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-2 font-body text-body-md focus:bg-surface-card focus:border-primary focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>

          {/* 5 Product Cards Per Row */}
          {loading ? (
            <p className="font-body text-body-md text-on-surface-muted py-6">
              Loading fresh groceries...
            </p>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-outline-variant bg-surface-card p-10 text-center">
              <p className="font-body text-body-md text-on-surface-muted">
                No products found matching your search or filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 items-stretch">
              {products.map((product) => {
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

                return (
                  <article
                    key={product.id}
                    className="flex flex-col justify-between rounded-xl border border-outline-variant bg-surface-card p-3.5 shadow-sm h-full"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="relative overflow-hidden rounded-lg bg-surface-subtle h-36 flex items-center justify-center">
                        <Link
                          to={`/products/${product.id}`}
                          className="h-36 w-full flex items-center justify-center"
                        >
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-36 w-full object-cover"
                            />
                          ) : (
                            <MaterialIcon name="inventory" className="h-8 w-8 text-primary" />
                          )}
                        </Link>

                        <span
                          className={`absolute top-2 left-2 rounded-full px-2 py-0.5 font-label text-label-sm ${
                            canBuy
                              ? "bg-secondary-container text-on-secondary-container"
                              : "bg-accent text-on-accent"
                          }`}
                        >
                          {canBuy ? `In Stock (${availableStock})` : "Out of Stock"}
                        </span>

                        {activeVariant && (
                          <button
                            type="button"
                            aria-label={`Save ${product.name} to wishlist`}
                            disabled={busyVariantId === activeVariant.id}
                            onClick={() => void handleToggleWishlist(activeVariant.id)}
                            className={`absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                              isWishlisted
                                ? "bg-error text-on-error"
                                : "bg-surface-card/90 text-on-surface-muted hover:text-error"
                            }`}
                          >
                            <MaterialIcon name="favorite" className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col gap-1">
                        <Link
                          to={`/shops/${product.shopId}`}
                          className="font-label text-label-sm text-primary truncate hover:underline"
                        >
                          {product.shopName}
                        </Link>
                        <Link
                          to={`/products/${product.id}`}
                          className="font-headline text-title-md text-on-surface-card leading-snug line-clamp-1 hover:text-primary transition-colors"
                        >
                          {product.name}
                        </Link>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          {activeVariant
                            ? `${activeVariant.unit} • ${canBuy ? "In Stock" : "Unavailable"}`
                            : product.categoryName}
                        </span>
                      </div>

                      {product.variants.length > 1 && (
                        <div className="flex flex-wrap gap-1">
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
                              className={`rounded-md border px-2 py-0.5 font-label text-label-sm transition-colors ${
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
                    </div>

                    <div className="flex flex-col gap-2.5 pt-3">
                      <div className="flex items-baseline justify-between gap-2 tabular-nums">
                        <span className="font-headline text-title-md text-on-surface-card">
                          ₹{activeVariant?.price ?? 0}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          {product.categoryName}
                        </span>
                      </div>
                      {activeVariant && (
                        <button
                          type="button"
                          disabled={!canBuy || busyVariantId === activeVariant.id}
                          onClick={() => void handleAddToCart(activeVariant.id, product.name)}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-primary py-2 px-3 font-label text-label-md text-on-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          <MaterialIcon name="add_shopping_cart" className="h-4 w-4" />
                          <span>{canBuy ? "Add to Cart" : "Unavailable"}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 pt-2">
              <span className="font-body text-body-sm text-on-surface-muted">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} items)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  fullWidth={false}
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  disabled={page >= pagination.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* AI RECIPE ASSISTANT PROMOTIONAL SECTION */}
        <section
          id="ai-recipes"
          aria-label="AI Recipe Assistant"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full"
        >
          <div className="rounded-xl bg-primary text-on-primary p-8 sm:p-10 lg:p-12 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-primary-hover border border-on-primary/15 px-3.5 py-1 text-secondary-container">
                <MaterialIcon name="auto_awesome" />
                <span className="font-label text-label-sm">Cooksy AI Kitchen</span>
              </div>

              <h2 className="font-headline text-headline-lg text-on-primary">
                Not Sure What to Cook Today?
              </h2>

              <p className="font-body text-body-lg text-on-primary max-w-prose">
                Tell Cooksy what ingredients you have. Our AI Recipe Assistant will help you
                discover delicious meals you can prepare.
              </p>

              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <li className="flex items-center gap-2.5">
                  <MaterialIcon name="auto_awesome" className="text-secondary-container" />
                  <span className="font-body text-body-sm text-on-primary">
                    Generate personalized recipes.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <MaterialIcon name="kitchen" className="text-secondary-container" />
                  <span className="font-body text-body-sm text-on-primary">
                    Discover meals from available ingredients.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <MaterialIcon name="storefront" className="text-accent" />
                  <span className="font-body text-body-sm text-on-primary">
                    Find matching groceries from nearby shops.
                  </span>
                </li>
              </ul>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <div className="relative flex-1">
                  <MaterialIcon
                    name="restaurant_menu"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-muted"
                  />
                  <input
                    type="text"
                    value={ingredientsInput}
                    onChange={(e) => setIngredientsInput(e.target.value)}
                    placeholder="Enter ingredients you have... e.g. tomato, onion, potato"
                    aria-label="Enter ingredients you have"
                    className="w-full rounded-md border border-outline-variant bg-surface-card py-3.5 pl-11 pr-4 font-body text-body-md text-on-surface-card placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAiPreview}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-6 py-3.5 font-label text-label-lg text-on-accent shadow-sm hover:opacity-95 transition-opacity shrink-0"
                >
                  <MaterialIcon name="auto_awesome" />
                  <span>Generate Recipes with AI</span>
                </button>
              </div>

              {aiPreviewNote && (
                <p className="rounded-md bg-primary-hover/80 border border-on-primary/20 px-4 py-2.5 font-body text-body-sm text-secondary-container">
                  {aiPreviewNote}
                </p>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-on-primary/15 shadow-md">
                <img
                  src={AI_MEAL_IMAGE_URL}
                  alt="Freshly prepared spiced vegetable curry bowl with saffron rice and herbs"
                  className="w-full h-72 sm:h-80 object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* FROM OUR FOOD COMMUNITY */}
        <section
          id="community"
          aria-label="From Our Food Community"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col gap-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-lg text-on-surface">
                From Our Food Community
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Get inspired by food lovers and home chefs.
              </p>
            </div>
            <Badge tone="subtle">Full Community Feed arrives in Week 4</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {COMMUNITY_POSTS.map((post) => {
              const isLiked = Boolean(likedPosts[post.id]);
              return (
                <article
                  key={post.id}
                  className="flex flex-col justify-between rounded-xl border border-outline-variant bg-surface-card overflow-hidden shadow-sm h-full"
                >
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between gap-3 p-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-full font-headline text-label-lg border border-outline-variant ${post.avatarClass}`}
                          aria-hidden="true"
                        >
                          {post.initials}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-on-surface-card">
                            {post.author}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-muted">
                            {post.timeAgo}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 font-label text-label-sm ${post.tagClass}`}
                      >
                        {post.tag}
                      </span>
                    </div>
                    <img src={post.imageUrl} alt={post.tag} className="h-56 w-full object-cover" />
                    <p className="p-4 font-body text-body-md text-on-surface-card">
                      {post.caption}
                    </p>
                  </div>
                  <div className="flex items-center gap-5 px-4 py-3 border-t border-outline-variant text-on-surface-muted">
                    <button
                      type="button"
                      onClick={() =>
                        setLikedPosts((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      className={`inline-flex items-center gap-1.5 font-label text-label-md transition-colors tabular-nums ${
                        isLiked ? "text-primary" : "hover:text-primary"
                      }`}
                    >
                      <MaterialIcon name="favorite" />
                      <span>{post.initialLikes + (isLiked ? 1 : 0)}</span>
                    </button>
                    <span className="inline-flex items-center gap-1.5 font-label text-label-md tabular-nums">
                      <MaterialIcon name="chat_bubble" />
                      <span>{post.comments}</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* PROMOTIONAL SUBSCRIPTION BANNER */}
        <section
          aria-label="Join Cooksy newsletter"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full"
        >
          <div className="rounded-xl border border-outline-variant bg-surface-card p-8 sm:p-10 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex flex-col gap-1.5 max-w-xl">
              <h2 className="font-headline text-headline-md text-primary">
                Good Food Brings People Together.
              </h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Join the Cooksy community and discover something delicious every day.
              </p>
              {newsletterNote && (
                <p className="font-label text-label-md text-primary pt-1">{newsletterNote}</p>
              )}
            </div>
            <form
              onSubmit={handleNewsletterSubmit}
              className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:min-w-[420px]"
            >
              <input
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address"
                aria-label="Email subscription"
                required
                className="flex-1 rounded-md border border-outline-variant bg-surface-subtle py-3 px-4 font-body text-body-md text-on-surface placeholder:text-outline focus:bg-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="submit"
                className="rounded-md bg-primary px-6 py-3 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors shrink-0"
              >
                Join Cooksy
              </button>
            </form>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
