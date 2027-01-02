import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { MyShopSection, type ShopDraft } from "../components/organisms/MyShopSection";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { CategoryDto, InventoryItemDto, ProductDto, ShopDto } from "../types/marketplace";

type SidebarSection =
  | "dashboard"
  | "my-shop"
  | "products"
  | "inventory"
  | "orders"
  | "delivery"
  | "earnings"
  | "analytics"
  | "reviews"
  | "notifications"
  | "settings";

type SalesRange = "daily" | "weekly" | "monthly";

const CHART_DATA: Record<
  SalesRange,
  {
    sub: string;
    rev: string;
    orders: string;
    rate: string;
    line: string;
    area: string;
    labels: string[];
  }
> = {
  daily: {
    sub: "Hourly revenue trend preview (live revenue begins with Week 3 Orders)",
    rev: "₹1,842",
    orders: "0",
    rate: "100%",
    line: "M 55 150 L 155 138 L 255 104 L 355 92 L 455 70 L 555 58 L 645 48",
    area: "M 55 150 L 155 138 L 255 104 L 355 92 L 455 70 L 555 58 L 645 48 L 645 174 L 55 174 Z",
    labels: ["8am", "10am", "12pm", "2pm", "4pm", "6pm", "8pm"],
  },
  weekly: {
    sub: "Weekly revenue trend preview (live revenue begins with Week 3 Orders)",
    rev: "₹12,480",
    orders: "0",
    rate: "100%",
    line: "M 55 130 L 155 110 L 255 118 L 355 78 L 455 86 L 555 54 L 645 42",
    area: "M 55 130 L 155 110 L 255 118 L 355 78 L 455 86 L 555 54 L 645 42 L 645 174 L 55 174 Z",
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
  monthly: {
    sub: "Monthly revenue performance preview (live revenue begins with Week 3 Orders)",
    rev: "₹51,920",
    orders: "0",
    rate: "100%",
    line: "M 55 140 L 155 122 L 255 96 L 355 88 L 455 64 L 555 48 L 645 34",
    area: "M 55 140 L 155 122 L 255 96 L 355 88 L 455 64 L 555 48 L 645 34 L 645 174 L 55 174 Z",
    labels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7"],
  },
};

const SIDEBAR_ITEMS: Array<{
  id: SidebarSection;
  label: string;
  icon: string;
  weekBadge?: string;
}> = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "my-shop", label: "My Shop", icon: "storefront" },
  { id: "products", label: "Products", icon: "grocery" },
  { id: "inventory", label: "Inventory", icon: "inventory_2" },
  { id: "orders", label: "Orders", icon: "receipt_long", weekBadge: "W3" },
  { id: "delivery", label: "Delivery Management", icon: "local_shipping", weekBadge: "W3" },
  { id: "earnings", label: "Earnings & Payouts", icon: "payments", weekBadge: "W3" },
  { id: "analytics", label: "Analytics & Reports", icon: "bar_chart", weekBadge: "W3" },
  { id: "reviews", label: "Customer Reviews", icon: "reviews", weekBadge: "W4" },
  { id: "notifications", label: "Notifications", icon: "notifications" },
  { id: "settings", label: "Settings", icon: "settings" },
];

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function readShopDraft(email: string): ShopDraft | null {
  const raw = localStorage.getItem(`cooksy_shop_draft_${email.toLowerCase()}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ShopDraft;
  } catch {
    return null;
  }
}

export function ShopkeeperDashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [activeSection, setActiveSection] = useState<SidebarSection>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [salesRange, setSalesRange] = useState<SalesRange>("weekly");

  const [shop, setShop] = useState<ShopDto | null>(null);
  const [shopDraft, setShopDraft] = useState<ShopDraft | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [inventoryMap, setInventoryMap] = useState<Record<string, InventoryItemDto>>({});
  const [stockDrafts, setStockDrafts] = useState<
    Record<string, { qty: string; price: string; isAvailable: boolean }>
  >({});

  // New Product + First Variant form
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodDescription, setProdDescription] = useState("");
  const [prodImageUrl, setProdImageUrl] = useState("");
  const [variantSku, setVariantSku] = useState("");
  const [variantName, setVariantName] = useState("500 g Pack");
  const [variantUnit, setVariantUnit] = useState("500 g");
  const [variantPrice, setVariantPrice] = useState("");
  const [initialStock, setInitialStock] = useState("25");

  // Edit Product inline form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editProdName, setEditProdName] = useState("");
  const [editProdDescription, setEditProdDescription] = useState("");
  const [editProdImageUrl, setEditProdImageUrl] = useState("");
  const [editProdIsActive, setEditProdIsActive] = useState(true);

  // Extra Variant inline form
  const [addingVariantProductId, setAddingVariantProductId] = useState<string | null>(null);
  const [extraSku, setExtraSku] = useState("");
  const [extraVariantName, setExtraVariantName] = useState("");
  const [extraUnit, setExtraUnit] = useState("");
  const [extraPrice, setExtraPrice] = useState("");
  const [extraStock, setExtraStock] = useState("15");

  const [loading, setLoading] = useState(true);
  const [savingShop, setSavingShop] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingEditProduct, setSavingEditProduct] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const loadMarketplaceData = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "SHOPKEEPER") {
      navigate("/shopkeeper/login", { replace: true });
      return;
    }

    setLoading(true);
    try {
      const [cats, existingShop] = await Promise.all([
        marketplaceApi.listCategories(),
        marketplaceApi.getMyShop(token),
      ]);
      setCategories(cats);
      if (cats.length > 0) {
        setProdCategoryId((prev) => prev || cats[0].id);
      }

      if (existingShop) {
        setShop(existingShop);
        const [prodRes, invItems] = await Promise.all([
          marketplaceApi.listMyProducts(token, { page: 1, limit: 50 }),
          marketplaceApi.getShopInventory(token),
        ]);
        setProducts(prodRes.items);

        const invMap: Record<string, InventoryItemDto> = {};
        for (const item of invItems) {
          invMap[item.productVariantId] = item;
        }
        setInventoryMap(invMap);

        const drafts: Record<string, { qty: string; price: string; isAvailable: boolean }> = {};
        for (const prod of prodRes.items) {
          for (const variant of prod.variants) {
            const inv = invMap[variant.id];
            drafts[variant.id] = {
              qty: String(inv?.quantityOnHand ?? 0),
              price: String(variant.price),
              isAvailable: inv?.isAvailable ?? true,
            };
          }
        }
        setStockDrafts(drafts);
      } else {
        setActiveSection("my-shop");
        setShopDraft(readShopDraft(user.email));
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load shopkeeper dashboard",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [navigate, showToast, user]);

  useEffect(() => {
    void loadMarketplaceData();
  }, [loadMarketplaceData]);

  const lowStockAlerts = useMemo(() => {
    const alerts: Array<{
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      availableStock: number;
    }> = [];

    for (const product of products) {
      for (const variant of product.variants) {
        const inv = inventoryMap[variant.id];
        const qty = inv?.availableStock ?? 0;
        if (!inv || inv.isLowStock || qty <= 5) {
          alerts.push({
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            variantLabel: variant.unit,
            availableStock: qty,
          });
        }
      }
    }
    return alerts;
  }, [inventoryMap, products]);

  const totalVariants = useMemo(
    () => products.reduce((sum, p) => sum + p.variants.length, 0),
    [products],
  );

  const totalUnitsOnHand = useMemo(
    () => Object.values(inventoryMap).reduce((sum, item) => sum + item.availableStock, 0),
    [inventoryMap],
  );

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/shopkeeper/login");
  };

  const handleImageUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    folder: "products" | "shops",
    onUploaded: (url: string) => void,
  ) => {
    const file = event.target.files?.[0];
    const token = localStorage.getItem("cooksy_access_token");
    if (!file || !token) return;

    setUploadingImage(true);
    try {
      const uploaded = await marketplaceApi.uploadFile(token, file, folder);
      onUploaded(uploaded.url);
      showToast(`Image "${uploaded.fileName}" uploaded.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Image upload failed", "error");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveShop = async (payload: Record<string, unknown>) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user) return;

    setSavingShop(true);
    try {
      const saved = await marketplaceApi.upsertMyShop(token, payload);
      localStorage.removeItem(`cooksy_shop_draft_${user.email.toLowerCase()}`);
      setShop(saved);
      showToast(
        saved.status === "APPROVED"
          ? "Shop profile, hours, and delivery settings saved!"
          : "Shop submitted! Waiting for Admin approval in /admin/shops.",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save shop profile", "error");
    } finally {
      setSavingShop(false);
    }
  };

  const handleToggleShopOpen = async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !shop) return;

    try {
      const updated = await marketplaceApi.updateMyShop(token, { isOpen: !shop.isOpen });
      setShop(updated);
      showToast(
        updated.isOpen ? "Shop is now OPEN for orders." : "Shop marked as CLOSED.",
        updated.isOpen ? "success" : "info",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to toggle shop status", "error");
    }
  };

  const handleCreateProduct = async (event: FormEvent) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setSavingProduct(true);
    try {
      const created = await marketplaceApi.createProduct(token, {
        categoryId: prodCategoryId,
        name: prodName.trim(),
        description: prodDescription.trim() || undefined,
        imageUrl: prodImageUrl.trim() || undefined,
        isActive: true,
        variants: [
          {
            sku: variantSku.trim(),
            name: variantName.trim(),
            unit: variantUnit.trim(),
            price: Number(variantPrice),
            isActive: true,
          },
        ],
      });

      const firstVariant = created.variants[0];
      if (firstVariant) {
        await marketplaceApi.upsertStock(token, {
          productVariantId: firstVariant.id,
          quantityOnHand: Math.max(0, Number(initialStock) || 0),
          reorderLevel: 5,
          isAvailable: true,
          note: "Initial product stock",
        });
      }

      setProdName("");
      setProdDescription("");
      setProdImageUrl("");
      setVariantSku("");
      setVariantPrice("");
      setInitialStock("25");
      showToast(`Product "${created.name}" created with initial stock!`);
      await loadMarketplaceData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create product", "error");
    } finally {
      setSavingProduct(false);
    }
  };

  const startEditingProduct = (product: ProductDto) => {
    if (editingProductId === product.id) {
      setEditingProductId(null);
      return;
    }
    setAddingVariantProductId(null);
    setEditingProductId(product.id);
    setEditCategoryId(product.categoryId);
    setEditProdName(product.name);
    setEditProdDescription(product.description ?? "");
    setEditProdImageUrl(product.imageUrl ?? "");
    setEditProdIsActive(product.isActive);
  };

  const handleUpdateProduct = async (event: FormEvent, productId: string) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setSavingEditProduct(true);
    try {
      const updated = await marketplaceApi.updateProduct(token, productId, {
        categoryId: editCategoryId,
        name: editProdName.trim(),
        description: editProdDescription.trim() || undefined,
        imageUrl: editProdImageUrl.trim() || undefined,
        isActive: editProdIsActive,
      });
      setEditingProductId(null);
      showToast(`Updated product "${updated.name}".`);
      await loadMarketplaceData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update product", "error");
    } finally {
      setSavingEditProduct(false);
    }
  };

  const handleSaveVariantAndStock = async (variantId: string, originalPrice: number) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    const draft = stockDrafts[variantId] ?? {
      qty: "0",
      price: String(originalPrice),
      isAvailable: true,
    };
    const nextPrice = Number(draft.price);

    setSavingVariantId(variantId);
    try {
      if (Number.isFinite(nextPrice) && nextPrice > 0 && nextPrice !== originalPrice) {
        await marketplaceApi.updateVariant(token, variantId, { price: nextPrice });
      }

      const updated = await marketplaceApi.upsertStock(token, {
        productVariantId: variantId,
        quantityOnHand: Math.max(0, Number(draft.qty) || 0),
        isAvailable: draft.isAvailable,
      });
      setInventoryMap((prev) => ({ ...prev, [variantId]: updated }));
      showToast(
        `Saved! Price ₹${nextPrice > 0 ? nextPrice : originalPrice}, Stock ${updated.availableStock}.`,
      );
      await loadMarketplaceData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to update price or inventory",
        "error",
      );
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleAddExtraVariant = async (event: FormEvent, productId: string) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setSavingVariantId(productId);
    try {
      const createdVariant = await marketplaceApi.addVariant(token, productId, {
        sku: extraSku.trim(),
        name: extraVariantName.trim(),
        unit: extraUnit.trim(),
        price: Number(extraPrice),
        isActive: true,
      });

      await marketplaceApi.upsertStock(token, {
        productVariantId: createdVariant.id,
        quantityOnHand: Math.max(0, Number(extraStock) || 0),
        isAvailable: true,
      });

      setAddingVariantProductId(null);
      setExtraSku("");
      setExtraVariantName("");
      setExtraUnit("");
      setExtraPrice("");
      showToast(`Added variant "${createdVariant.name}".`);
      await loadMarketplaceData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add variant", "error");
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleDeleteProduct = async (productId: string, name: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;
    try {
      await marketplaceApi.deleteProduct(token, productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showToast(`Deleted product "${name}".`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete product", "error");
    }
  };

  if (!user) return null;

  const initials = user.fullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const currentChart = CHART_DATA[salesRange];

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface font-body flex flex-col lg:flex-row">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-light-scrim/40 z-30 lg:hidden"
        />
      )}

      {/* 1. Fixed / Collapsible Left Sidebar Navigation */}
      <aside
        aria-label="Shopkeeper navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-light-surface-container-lowest border-r border-light-outline-variant/60 flex flex-col justify-between min-h-screen transform lg:translate-x-0 lg:static lg:shrink-0 transition-transform duration-150 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between px-2 py-2 border-b border-light-outline-variant/40 pb-4">
            <div className="flex items-center gap-2">
              <div
                className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm"
                aria-hidden="true"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Cooksy logo</title>
                  <path
                    d="M12 3C7.58172 3 4 6.58172 4 11C4 15.4183 7.58172 19 12 19C16.4183 19 20 15.4183 20 11"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M14.5 4.5C14.5 4.5 18.5 3.5 20.5 6.5C18.5 9.5 14.5 8.5 14.5 8.5C14.5 8.5 13.5 6.5 14.5 4.5Z"
                    fill="#ABFFBF"
                  />
                  <path
                    d="M8.5 12.5C9.5 14.2 11 15 12.5 15C14.2 15 15.5 14 16.2 12.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="flex flex-col">
                <span className="font-display text-title-md text-light-on-surface leading-none">
                  Cooksy
                </span>
                <span className="font-label text-label-sm text-light-primary mt-0.5">
                  Shopkeeper Portal
                </span>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-md text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <MaterialIcon name="close" />
            </button>
          </div>

          <nav className="flex flex-col gap-1">
            {SIDEBAR_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md font-label text-label-md text-left transition-colors ${
                    active
                      ? "bg-light-secondary-container text-light-on-secondary-container"
                      : "text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <MaterialIcon name={item.icon} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === "inventory" && lowStockAlerts.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-warning text-on-warning font-mono text-label-sm tabular-nums">
                      {lowStockAlerts.length}
                    </span>
                  )}
                  {item.weekBadge && (
                    <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-mono text-label-sm">
                      {item.weekBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-light-outline-variant/40">
          <div className="rounded-lg bg-light-surface-container-low p-3 flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <MaterialIcon name="verified" />
            </span>
            <div className="min-w-0">
              <p className="font-label text-label-sm text-light-on-surface truncate">
                {shop?.shopName ?? "Register Your Shop"}
              </p>
              <p className="font-body text-body-sm text-light-primary truncate">
                {shop?.status === "APPROVED"
                  ? "Verified Merchant"
                  : shop?.status === "PENDING"
                    ? "Pending Approval"
                    : "Setup Required"}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant/50 sticky top-0 z-20">
          <div className="px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
              >
                <MaterialIcon name="menu" />
              </button>

              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface leading-tight">
                  Welcome back, {user.fullName.split(" ")[0]}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {shop ? `${shop.shopName} · ${shop.district}` : "Complete your shop profile"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {shop && (
                <button
                  type="button"
                  aria-pressed={shop.isOpen}
                  onClick={() => void handleToggleShopOpen()}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
                    shop.isOpen
                      ? "bg-light-secondary-container text-light-on-secondary-container"
                      : "bg-light-surface-container-high text-light-on-surface-variant"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      shop.isOpen ? "bg-light-primary" : "bg-light-outline"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{shop.isOpen ? "Shop Open" : "Shop Closed"}</span>
                </button>
              )}

              <button
                type="button"
                aria-label="View alerts"
                onClick={() => setActiveSection("inventory")}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant/60 bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
              >
                <MaterialIcon name="notifications" />
                {lowStockAlerts.length > 0 && (
                  <span
                    className="w-2 h-2 rounded-full bg-warning absolute top-1.5 right-1.5"
                    aria-hidden="true"
                  />
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((prev) => !prev)}
                  className="flex items-center gap-2 p-1 pr-2 rounded-full border border-light-outline-variant/60 bg-light-surface-container-lowest hover:bg-light-surface-container-low transition-colors"
                >
                  <span className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-sm">
                    {initials}
                  </span>
                  <span className="hidden md:inline font-label text-label-sm text-light-on-surface">
                    {user.fullName.split(" ")[0]}
                  </span>
                  <MaterialIcon name="expand_more" className="text-light-on-surface-variant" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest shadow-lg py-1 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection("my-shop");
                        setProfileOpen(false);
                      }}
                      className="w-full text-left block px-4 py-2 font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low"
                    >
                      Shop Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection("products");
                        setProfileOpen(false);
                      }}
                      className="w-full text-left block px-4 py-2 font-body text-body-md text-light-on-surface hover:bg-light-surface-container-low"
                    >
                      Manage Products
                    </button>
                    <hr className="my-1 border-light-outline-variant/40" />
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full text-left block px-4 py-2 font-body text-body-md text-light-error hover:bg-light-error-container/30"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 flex flex-col gap-8 max-w-7xl w-full mx-auto">
          {shop?.status === "PENDING" && (
            <div className="rounded-xl border border-warning/40 bg-warning-container p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="font-headline text-title-md text-on-warning-container">
                  Waiting for Admin Approval
                </p>
                <p className="font-body text-body-md text-on-warning-container">
                  Log into <strong>/admin/shops</strong> to approve your store, then click refresh
                  to unlock Product &amp; Inventory CRUD.
                </p>
              </div>
              <Button
                variant="secondary"
                fullWidth={false}
                isLoading={loading}
                onClick={() => void loadMarketplaceData()}
              >
                Check Approval Status
              </Button>
            </div>
          )}

          {/* SECTION 1: OVERVIEW DASHBOARD */}
          {activeSection === "dashboard" && (
            <>
              <section
                aria-label="Business overview metrics"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Store Approval Status
                    </span>
                    <span
                      className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <MaterialIcon name="storefront" />
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-headline-md text-light-on-surface">
                      {shop?.status ?? "UNREGISTERED"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                      {shop?.isOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {shop?.operatingHours ?? "Save shop hours in My Shop"}
                  </p>
                </article>

                <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Stocked Units
                    </span>
                    <span
                      className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <MaterialIcon name="payments" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                      {totalUnitsOnHand}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                      {totalVariants} SKUs
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Total units available across variants
                  </p>
                </article>

                <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Active Products
                    </span>
                    <span
                      className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <MaterialIcon name="inventory_2" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                      {products.filter((p) => p.isActive).length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSection("products")}
                      className="px-2 py-0.5 rounded-full bg-light-surface-container-high text-light-primary font-label text-label-sm hover:underline"
                    >
                      + Add Product
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Across {categories.length} grocery categories
                  </p>
                </article>

                <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      Low Stock Products
                    </span>
                    <span
                      className="w-9 h-9 rounded-md bg-warning/15 text-warning flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <MaterialIcon name="warning" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-headline-md text-light-on-surface tabular-nums">
                      {lowStockAlerts.length}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                        lowStockAlerts.length > 0
                          ? "bg-warning text-on-warning"
                          : "bg-light-secondary-container text-light-on-secondary-container"
                      }`}
                    >
                      {lowStockAlerts.length > 0 ? "Needs Restock" : "All Healthy"}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Live threshold monitored by Inventory Service
                  </p>
                </article>
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-stretch">
                <article className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
                  <header className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-headline text-headline-md text-light-on-surface">
                        Sales Analytics
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {currentChart.sub}
                      </p>
                    </div>

                    <fieldset
                      aria-label="Sales timeframe"
                      className="inline-flex items-center p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50"
                    >
                      {(["daily", "weekly", "monthly"] as const).map((range) => (
                        <button
                          key={range}
                          type="button"
                          onClick={() => setSalesRange(range)}
                          className={`px-3 py-1.5 rounded-md font-label text-label-sm capitalize transition-colors ${
                            salesRange === range
                              ? "bg-light-primary text-light-on-primary shadow-sm"
                              : "text-light-on-surface-variant hover:text-light-on-surface"
                          }`}
                        >
                          {range}
                        </button>
                      ))}
                    </fieldset>
                  </header>

                  <div className="grid grid-cols-3 gap-4 p-4 rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Preview Revenue
                      </span>
                      <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                        {currentChart.rev}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Completed Orders
                      </span>
                      <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                        {currentChart.orders}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Store Readiness
                      </span>
                      <span className="font-title text-title-lg text-light-primary tabular-nums">
                        {currentChart.rate}
                      </span>
                    </div>
                  </div>

                  <div className="w-full pt-2">
                    <svg
                      viewBox="0 0 680 210"
                      className="w-full h-52 block"
                      role="img"
                      aria-label="Revenue trend chart preview"
                    >
                      <title>Sales Revenue Trend Preview</title>
                      <defs>
                        <linearGradient id="cooksyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#006030" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#006030" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <line
                        x1="40"
                        y1="24"
                        x2="660"
                        y2="24"
                        stroke="#DFE4DC"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1="40"
                        y1="74"
                        x2="660"
                        y2="74"
                        stroke="#DFE4DC"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1="40"
                        y1="124"
                        x2="660"
                        y2="124"
                        stroke="#DFE4DC"
                        strokeDasharray="4 4"
                      />
                      <line x1="40" y1="174" x2="660" y2="174" stroke="#BECABD" />
                      <text x="6" y="28" fill="#6F7A6F" fontSize="11">
                        ₹2.5k
                      </text>
                      <text x="6" y="78" fill="#6F7A6F" fontSize="11">
                        ₹1.8k
                      </text>
                      <text x="6" y="128" fill="#6F7A6F" fontSize="11">
                        ₹1.0k
                      </text>
                      <text x="6" y="178" fill="#6F7A6F" fontSize="11">
                        ₹0
                      </text>
                      <path d={currentChart.area} fill="url(#cooksyAreaGrad)" />
                      <path
                        d={currentChart.line}
                        fill="none"
                        stroke="#006030"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <g
                        fill="#3F4940"
                        fontSize="11"
                        fontFamily="Inter, sans-serif"
                        textAnchor="middle"
                      >
                        {currentChart.labels.map((lbl, idx) => (
                          <text key={lbl} x={55 + idx * 98} y="196">
                            {lbl}
                          </text>
                        ))}
                      </g>
                    </svg>
                  </div>
                </article>

                <article className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
                  <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-4">
                    <div>
                      <h2 className="font-headline text-title-lg text-light-on-surface">
                        Delivery Overview
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Store fulfillment &amp; Week 3 dispatch
                      </p>
                    </div>
                    <span
                      className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <MaterialIcon name="local_shipping" />
                    </span>
                  </header>

                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-md bg-warning/15 text-warning flex items-center justify-center shrink-0">
                          <MaterialIcon name="pending_actions" />
                        </span>
                        <span className="font-label text-label-md text-light-on-surface">
                          Delivery Mode
                        </span>
                      </div>
                      <span className="font-title text-label-lg text-light-on-surface">
                        {shop?.deliveryAvailable ? "Enabled" : "Disabled"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
                          <MaterialIcon name="two_wheeler" />
                        </span>
                        <span className="font-label text-label-md text-light-on-surface">
                          Store Pickup
                        </span>
                      </div>
                      <span className="font-title text-label-lg text-light-on-surface">
                        {shop?.pickupAvailable ? "Enabled" : "Disabled"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                          <MaterialIcon name="task_alt" />
                        </span>
                        <span className="font-label text-label-md text-light-on-surface">
                          Delivery Fee
                        </span>
                      </div>
                      <span className="font-title text-title-lg text-light-on-surface tabular-nums">
                        ₹{shop?.deliveryFee ?? 0}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-lg bg-light-secondary-container/50 border border-light-outline-variant/40">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-md bg-light-surface-container-lowest text-light-primary flex items-center justify-center shrink-0">
                          <MaterialIcon name="groups" />
                        </span>
                        <span className="font-label text-label-md text-light-on-surface">
                          Min. Order Amount
                        </span>
                      </div>
                      <span className="font-title text-title-lg text-light-primary tabular-nums">
                        ₹{shop?.minOrderAmount ?? 0}
                      </span>
                    </div>
                  </div>
                </article>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
                <article className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
                  <header className="flex items-center justify-between gap-4 border-b border-light-outline-variant/40 pb-4">
                    <div>
                      <h2 className="font-headline text-headline-md text-light-on-surface">
                        Recent Orders
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Live customer order queue unlocks in Week 3 (Commerce Checkout Service)
                      </p>
                    </div>
                    <Badge tone="subtle">Week 3 Feature</Badge>
                  </header>

                  <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface p-8 text-center flex flex-col items-center gap-3">
                    <MaterialIcon name="receipt_long" className="h-8 w-8 text-light-primary" />
                    <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                      Once Week 3 Checkout &amp; Order Placement goes live, incoming customer orders
                      will appear here for instant accept, pack, and dispatch.
                    </p>
                    <Button
                      variant="secondary"
                      fullWidth={false}
                      onClick={() => setActiveSection("products")}
                    >
                      Manage My Products ({products.length})
                    </Button>
                  </div>
                </article>

                <article className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
                  <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant/40 pb-4">
                    <div>
                      <h2 className="font-headline text-title-lg text-light-on-surface">
                        Inventory Alerts
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Products running low on shelf
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-warning text-on-warning font-label text-label-sm tabular-nums whitespace-nowrap shrink-0">
                      {lowStockAlerts.length} urgent
                    </span>
                  </header>

                  {lowStockAlerts.length === 0 ? (
                    <div className="rounded-lg bg-light-surface-container-low p-4 text-center">
                      <p className="font-body text-body-sm text-light-primary">
                        All product variants are well-stocked right now!
                      </p>
                    </div>
                  ) : (
                    <ul className="flex flex-col gap-2.5">
                      {lowStockAlerts.slice(0, 5).map((alert) => (
                        <li
                          key={alert.variantId}
                          className="flex items-center justify-between gap-2.5 p-3 rounded-lg bg-light-surface border border-light-outline-variant/50"
                        >
                          <div className="min-w-0">
                            <p className="font-title text-label-lg text-light-on-surface truncate">
                              {alert.productName} ({alert.variantLabel})
                            </p>
                            <p className="font-body text-body-sm text-warning tabular-nums">
                              {alert.availableStock} remaining
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveSection("inventory")}
                            className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm shrink-0 transition-colors"
                          >
                            Restock
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </div>
            </>
          )}

          {/* SECTION 2: MY SHOP */}
          {activeSection === "my-shop" && (
            <MyShopSection
              user={user}
              shop={shop}
              draft={shopDraft}
              uploadingImage={uploadingImage}
              savingShop={savingShop}
              onUploadImage={handleImageUpload}
              onSaveShop={handleSaveShop}
              onToggleShopOpen={handleToggleShopOpen}
              onResetFromServer={() => void loadMarketplaceData()}
              onGoToProducts={() => setActiveSection("products")}
            />
          )}

          {/* SECTION 3: PRODUCTS & INVENTORY */}
          {(activeSection === "products" || activeSection === "inventory") &&
            shop?.status !== "APPROVED" && (
              <div className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-8 text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Please register your shop in <strong>My Shop</strong> and wait for Admin approval
                  before adding products or inventory.
                </p>
              </div>
            )}

          {activeSection === "products" && shop?.status === "APPROVED" && (
            <div className="flex flex-col gap-6">
              <form
                onSubmit={handleCreateProduct}
                className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-6 shadow-sm flex flex-col gap-4"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Add New Grocery Product + Variant + Stock
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    required
                    placeholder="Product Name (e.g., Organic Tomatoes)"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <select
                    aria-label="Product category"
                    value={prodCategoryId}
                    onChange={(e) => setProdCategoryId(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 rounded-md border border-dashed border-outline-variant bg-light-surface px-3.5 py-2 cursor-pointer font-label text-label-sm text-light-primary">
                    <MaterialIcon name="upload" />
                    <span>{prodImageUrl ? "Image Uploaded" : "Upload Product Photo"}</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="sr-only"
                      onChange={(e) => void handleImageUpload(e, "products", setProdImageUrl)}
                    />
                  </label>
                  <input
                    required
                    placeholder="SKU (e.g., TOM-500G)"
                    value={variantSku}
                    onChange={(e) => setVariantSku(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <input
                    required
                    placeholder="Variant Name (e.g., 500 g Pack)"
                    value={variantName}
                    onChange={(e) => setVariantName(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <input
                    required
                    placeholder="Unit (e.g., 500 g)"
                    value={variantUnit}
                    onChange={(e) => setVariantUnit(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Price (₹)"
                    value={variantPrice}
                    onChange={(e) => setVariantPrice(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="Initial Stock Qty"
                    value={initialStock}
                    onChange={(e) => setInitialStock(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                  <input
                    placeholder="Short Description (optional)"
                    value={prodDescription}
                    onChange={(e) => setProdDescription(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" fullWidth={false} isLoading={savingProduct}>
                    <MaterialIcon name="add" />
                    <span>Add Product</span>
                  </Button>
                </div>
              </form>

              <div className="flex flex-col gap-4">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  My Products ({products.length})
                </h2>

                {products.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    No products added yet. Use the form above to add your first grocery item!
                  </p>
                ) : (
                  products.map((product) => (
                    <article
                      key={product.id}
                      className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-5 flex flex-col gap-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-center gap-4">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className="h-14 w-14 rounded-lg object-cover border border-outline-variant"
                            />
                          ) : (
                            <div className="h-14 w-14 rounded-lg bg-light-secondary-container text-light-primary flex items-center justify-center">
                              <MaterialIcon name="inventory" />
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-headline text-title-md text-light-on-surface">
                                {product.name}
                              </h3>
                              <Badge tone="subtle">{product.categoryName}</Badge>
                              {!product.isActive && <Badge tone="accent">Hidden</Badge>}
                            </div>
                            {product.description && (
                              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                                {product.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            fullWidth={false}
                            onClick={() => startEditingProduct(product)}
                          >
                            <MaterialIcon name="edit" />
                            <span>{editingProductId === product.id ? "Cancel" : "Edit"}</span>
                          </Button>
                          <Button
                            variant="secondary"
                            fullWidth={false}
                            onClick={() => {
                              setEditingProductId(null);
                              setAddingVariantProductId(
                                addingVariantProductId === product.id ? null : product.id,
                              );
                            }}
                          >
                            <MaterialIcon name="add" />
                            <span>Add Variant</span>
                          </Button>
                          <Button
                            variant="secondary"
                            fullWidth={false}
                            onClick={() => void handleDeleteProduct(product.id, product.name)}
                          >
                            <MaterialIcon name="delete" />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </div>

                      {editingProductId === product.id && (
                        <form
                          onSubmit={(e) => void handleUpdateProduct(e, product.id)}
                          className="rounded-lg bg-light-surface-container-low p-4 border border-light-primary/30 flex flex-col gap-3"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <input
                              required
                              placeholder="Product Name"
                              value={editProdName}
                              onChange={(e) => setEditProdName(e.target.value)}
                              className="rounded-md border border-outline-variant bg-surface-card px-3 py-2 text-body-md"
                            />
                            <select
                              aria-label="Edit product category"
                              value={editCategoryId}
                              onChange={(e) => setEditCategoryId(e.target.value)}
                              className="rounded-md border border-outline-variant bg-surface-card px-3 py-2 text-body-md"
                            >
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                            <label className="flex items-center gap-2 rounded-md border border-dashed border-outline-variant bg-surface-card px-3 py-2 cursor-pointer font-label text-label-sm text-light-primary">
                              <MaterialIcon name="upload" />
                              <span>
                                {editProdImageUrl ? "Change Product Photo" : "Upload Product Photo"}
                              </span>
                              <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp"
                                className="sr-only"
                                onChange={(e) =>
                                  void handleImageUpload(e, "products", setEditProdImageUrl)
                                }
                              />
                            </label>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <input
                              placeholder="Short Description"
                              value={editProdDescription}
                              onChange={(e) => setEditProdDescription(e.target.value)}
                              className="flex-1 rounded-md border border-outline-variant bg-surface-card px-3 py-2 text-body-md"
                            />

                            <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editProdIsActive}
                                onChange={(e) => setEditProdIsActive(e.target.checked)}
                              />
                              <span>Visible to Customers</span>
                            </label>

                            <Button type="submit" fullWidth={false} isLoading={savingEditProduct}>
                              Save Changes
                            </Button>
                          </div>
                        </form>
                      )}

                      {addingVariantProductId === product.id && (
                        <form
                          onSubmit={(e) => void handleAddExtraVariant(e, product.id)}
                          className="grid grid-cols-1 sm:grid-cols-6 gap-2 rounded-lg bg-light-surface-container-low p-3 border border-outline-variant"
                        >
                          <input
                            required
                            placeholder="SKU"
                            value={extraSku}
                            onChange={(e) => setExtraSku(e.target.value)}
                            className="rounded border border-outline-variant bg-surface-card px-2.5 py-1.5 text-body-sm"
                          />
                          <input
                            required
                            placeholder="Name (e.g., 1 kg)"
                            value={extraVariantName}
                            onChange={(e) => setExtraVariantName(e.target.value)}
                            className="rounded border border-outline-variant bg-surface-card px-2.5 py-1.5 text-body-sm"
                          />
                          <input
                            required
                            placeholder="Unit (1 kg)"
                            value={extraUnit}
                            onChange={(e) => setExtraUnit(e.target.value)}
                            className="rounded border border-outline-variant bg-surface-card px-2.5 py-1.5 text-body-sm"
                          />
                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="Price ₹"
                            value={extraPrice}
                            onChange={(e) => setExtraPrice(e.target.value)}
                            className="rounded border border-outline-variant bg-surface-card px-2.5 py-1.5 text-body-sm"
                          />
                          <input
                            required
                            type="number"
                            min="0"
                            placeholder="Stock"
                            value={extraStock}
                            onChange={(e) => setExtraStock(e.target.value)}
                            className="rounded border border-outline-variant bg-surface-card px-2.5 py-1.5 text-body-sm"
                          />
                          <Button
                            type="submit"
                            fullWidth={false}
                            isLoading={savingVariantId === product.id}
                          >
                            Save
                          </Button>
                        </form>
                      )}

                      <div className="flex flex-col gap-2">
                        {product.variants.map((variant) => {
                          const inv = inventoryMap[variant.id];
                          const draft = stockDrafts[variant.id] ?? {
                            qty: String(inv?.quantityOnHand ?? 0),
                            price: String(variant.price),
                            isAvailable: inv?.isAvailable ?? true,
                          };

                          return (
                            <div
                              key={variant.id}
                              className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg bg-light-surface-container-low p-3 border border-light-outline-variant/50"
                            >
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="font-label text-label-md text-light-on-surface">
                                  {variant.name}
                                </span>
                                <Badge tone="subtle">{variant.sku}</Badge>
                                <span className="font-label text-label-md text-light-primary">
                                  {variant.unit}
                                </span>
                                {inv?.isLowStock && <Badge tone="accent">Low Stock</Badge>}
                              </div>

                              <div className="flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-1.5 font-body text-body-sm">
                                  <span>Price ₹:</span>
                                  <input
                                    type="number"
                                    min="1"
                                    step="0.01"
                                    value={draft.price}
                                    onChange={(e) =>
                                      setStockDrafts((prev) => ({
                                        ...prev,
                                        [variant.id]: { ...draft, price: e.target.value },
                                      }))
                                    }
                                    className="w-20 rounded border border-outline-variant bg-surface-card px-2 py-1 text-body-sm"
                                  />
                                </label>

                                <label className="flex items-center gap-1.5 font-body text-body-sm">
                                  <span>Stock:</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={draft.qty}
                                    onChange={(e) =>
                                      setStockDrafts((prev) => ({
                                        ...prev,
                                        [variant.id]: { ...draft, qty: e.target.value },
                                      }))
                                    }
                                    className="w-20 rounded border border-outline-variant bg-surface-card px-2 py-1 text-body-sm"
                                  />
                                </label>

                                <label className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={draft.isAvailable}
                                    onChange={(e) =>
                                      setStockDrafts((prev) => ({
                                        ...prev,
                                        [variant.id]: { ...draft, isAvailable: e.target.checked },
                                      }))
                                    }
                                  />
                                  <span>Available</span>
                                </label>

                                <Button
                                  variant="secondary"
                                  fullWidth={false}
                                  isLoading={savingVariantId === variant.id}
                                  onClick={() =>
                                    void handleSaveVariantAndStock(variant.id, variant.price)
                                  }
                                >
                                  Save
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {activeSection === "inventory" && shop?.status === "APPROVED" && (
            <section className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-6 sm:p-8 shadow-sm flex flex-col gap-5">
              <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant/40 pb-4">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Live Inventory &amp; Price Manager
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Update shelf stock quantities, variant pricing, and item availability in real
                    time.
                  </p>
                </div>
                <Badge tone={lowStockAlerts.length > 0 ? "accent" : "primary"}>
                  {lowStockAlerts.length} Low Stock Alerts
                </Badge>
              </header>

              <div className="flex flex-col gap-3">
                {products.flatMap((product) =>
                  product.variants.map((variant) => {
                    const inv = inventoryMap[variant.id];
                    const draft = stockDrafts[variant.id] ?? {
                      qty: String(inv?.quantityOnHand ?? 0),
                      price: String(variant.price),
                      isAvailable: inv?.isAvailable ?? true,
                    };

                    return (
                      <div
                        key={variant.id}
                        className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg bg-light-surface-container-low p-4 border border-light-outline-variant/50"
                      >
                        <div>
                          <p className="font-headline text-title-md text-light-on-surface">
                            {product.name} — {variant.name}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            SKU: {variant.sku} · {variant.unit} · Available:{" "}
                            {inv?.availableStock ?? 0}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-1.5 font-body text-body-sm">
                            <span>Price ₹:</span>
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              value={draft.price}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [variant.id]: { ...draft, price: e.target.value },
                                }))
                              }
                              className="w-20 rounded border border-outline-variant bg-surface-card px-2 py-1 text-body-sm"
                            />
                          </label>

                          <label className="flex items-center gap-1.5 font-body text-body-sm">
                            <span>Stock:</span>
                            <input
                              type="number"
                              min="0"
                              value={draft.qty}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [variant.id]: { ...draft, qty: e.target.value },
                                }))
                              }
                              className="w-20 rounded border border-outline-variant bg-surface-card px-2 py-1 text-body-sm"
                            />
                          </label>

                          <label className="inline-flex items-center gap-1.5 font-body text-body-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.isAvailable}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [variant.id]: { ...draft, isAvailable: e.target.checked },
                                }))
                              }
                            />
                            <span>Available</span>
                          </label>

                          <Button
                            variant="secondary"
                            fullWidth={false}
                            isLoading={savingVariantId === variant.id}
                            onClick={() =>
                              void handleSaveVariantAndStock(variant.id, variant.price)
                            }
                          >
                            Save
                          </Button>
                        </div>
                      </div>
                    );
                  }),
                )}
              </div>
            </section>
          )}

          {/* SECTION 4: UPCOMING WEEK 3 / 4 TABS */}
          {(activeSection === "orders" ||
            activeSection === "delivery" ||
            activeSection === "earnings" ||
            activeSection === "analytics" ||
            activeSection === "reviews" ||
            activeSection === "notifications" ||
            activeSection === "settings") && (
            <section className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container-lowest p-8 text-center flex flex-col items-center gap-4 shadow-sm">
              <MaterialIcon name="schedule" className="h-10 w-10 text-light-primary" />
              <h2 className="font-headline text-headline-md text-light-on-surface capitalize">
                {activeSection.replace("-", " ")} Module
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                {activeSection === "reviews"
                  ? "Customer Reviews & Ratings will be unlocked alongside the Community & Feedback sprint."
                  : activeSection === "settings" || activeSection === "notifications"
                    ? "You can manage your store profile, delivery fees, and open/closed status directly inside My Shop."
                    : "Incoming customer orders, live payouts, and delivery partner assignments arrive next in Week 3!"}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button fullWidth={false} onClick={() => setActiveSection("dashboard")}>
                  Back to Overview
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  onClick={() => setActiveSection("my-shop")}
                >
                  Open My Shop Settings
                </Button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
