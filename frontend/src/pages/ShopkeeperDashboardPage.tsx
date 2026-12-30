import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { DashboardTemplate } from "../components/templates/DashboardTemplate";
import type { PublicUser } from "../types/identity";
import type { CategoryDto, InventoryItemDto, ProductDto, ShopDto } from "../types/marketplace";

interface ShopDraft {
  shopName?: string;
  shopCategory?: string;
  shopPhone?: string;
  shopEmail?: string;
  shopDescription?: string;
  shopState?: string;
  shopDistrict?: string;
  shopAddress?: string;
  shopPincode?: string;
}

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
  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [shop, setShop] = useState<ShopDto | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [inventoryMap, setInventoryMap] = useState<Record<string, InventoryItemDto>>({});
  const [stockDrafts, setStockDrafts] = useState<
    Record<string, { qty: string; isAvailable: boolean }>
  >({});

  // Shop registration / profile fields
  const [shopName, setShopName] = useState("");
  const [category, setCategory] = useState("organic");
  const [phone, setPhone] = useState("");
  const [shopEmail, setShopEmail] = useState("");
  const [description, setDescription] = useState("");
  const [state, setState] = useState("Karnataka");
  const [district, setDistrict] = useState("Bengaluru Urban");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [operatingHours, setOperatingHours] = useState("08:00 AM - 09:00 PM");
  const [minOrderAmount, setMinOrderAmount] = useState("100");
  const [deliveryFee, setDeliveryFee] = useState("25");
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [storefrontImageUrl, setStorefrontImageUrl] = useState("");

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

  // Extra Variant Modal/Inline form
  const [addingVariantProductId, setAddingVariantProductId] = useState<string | null>(null);
  const [extraSku, setExtraSku] = useState("");
  const [extraVariantName, setExtraVariantName] = useState("");
  const [extraUnit, setExtraUnit] = useState("");
  const [extraPrice, setExtraPrice] = useState("");
  const [extraStock, setExtraStock] = useState("15");

  const [loading, setLoading] = useState(true);
  const [savingShop, setSavingShop] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const populateShopForm = useCallback((existing: ShopDto) => {
    setShopName(existing.shopName);
    setCategory(existing.category);
    setPhone(existing.phone);
    setShopEmail(existing.email);
    setDescription(existing.description ?? "");
    setState(existing.state);
    setDistrict(existing.district);
    setAddress(existing.address);
    setPincode(existing.pincode);
    setOperatingHours(existing.operatingHours);
    setMinOrderAmount(String(existing.minOrderAmount));
    setDeliveryFee(String(existing.deliveryFee));
    setDeliveryAvailable(existing.deliveryAvailable);
    setPickupAvailable(existing.pickupAvailable);
    setStorefrontImageUrl(existing.storefrontImageUrl ?? "");
  }, []);

  const loadMarketplaceData = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "SHOPKEEPER") {
      navigate("/shopkeeper/login", { replace: true });
      return;
    }

    setError("");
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
        populateShopForm(existingShop);
        const [prodRes, invItems] = await Promise.all([
          marketplaceApi.listMyProducts(token, { page: 1, limit: 50 }),
          marketplaceApi.getShopInventory(token),
        ]);
        setProducts(prodRes.items);

        const invMap: Record<string, InventoryItemDto> = {};
        const drafts: Record<string, { qty: string; isAvailable: boolean }> = {};
        for (const item of invItems) {
          invMap[item.productVariantId] = item;
          drafts[item.productVariantId] = {
            qty: String(item.quantityOnHand),
            isAvailable: item.isAvailable,
          };
        }
        setInventoryMap(invMap);
        setStockDrafts(drafts);
      } else {
        const draft = readShopDraft(user.email);
        if (draft) {
          setShopName(draft.shopName ?? "");
          setCategory(draft.shopCategory || "organic");
          setPhone(draft.shopPhone ?? user.phone ?? "");
          setShopEmail(draft.shopEmail ?? user.email);
          setDescription(draft.shopDescription ?? "");
          setState(draft.shopState ?? "Karnataka");
          setDistrict(draft.shopDistrict ?? "Bengaluru Urban");
          setAddress(draft.shopAddress ?? "");
          setPincode(draft.shopPincode ?? "");
        } else {
          setPhone(user.phone ?? "");
          setShopEmail(user.email);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shopkeeper dashboard");
    } finally {
      setLoading(false);
    }
  }, [navigate, populateShopForm, user]);

  useEffect(() => {
    void loadMarketplaceData();
  }, [loadMarketplaceData]);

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

    setError("");
    setUploadingImage(true);
    try {
      const uploaded = await marketplaceApi.uploadFile(token, file, folder);
      onUploaded(uploaded.url);
      setSuccess(`Image "${uploaded.fileName}" uploaded.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveShop = async (event: FormEvent) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user) return;

    setError("");
    setSuccess("");
    setSavingShop(true);
    try {
      const saved = await marketplaceApi.upsertMyShop(token, {
        ownerName: user.fullName,
        shopName: shopName.trim(),
        category: category.trim(),
        phone: phone.replace(/\D/g, ""),
        email: shopEmail.trim(),
        description: description.trim() || undefined,
        state: state.trim(),
        district: district.trim(),
        address: address.trim(),
        pincode: pincode.trim(),
        operatingHours: operatingHours.trim(),
        deliveryAvailable,
        pickupAvailable,
        minOrderAmount: Number(minOrderAmount) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        storefrontImageUrl: storefrontImageUrl.trim() || undefined,
      });

      localStorage.removeItem(`cooksy_shop_draft_${user.email.toLowerCase()}`);
      setShop(saved);
      setSuccess(
        saved.status === "APPROVED"
          ? "Shop profile updated!"
          : "Shop submitted! Waiting for Admin approval in /admin/shops.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save shop profile");
    } finally {
      setSavingShop(false);
    }
  };

  const handleToggleShopOpen = async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !shop) return;

    setError("");
    try {
      const updated = await marketplaceApi.updateMyShop(token, { isOpen: !shop.isOpen });
      setShop(updated);
      setSuccess(updated.isOpen ? "Shop is now OPEN for orders." : "Shop marked as CLOSED.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle shop open status");
    }
  };

  const handleCreateProduct = async (event: FormEvent) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    setSuccess("");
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
      setSuccess(`Product "${created.name}" created with initial stock!`);
      await loadMarketplaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create product");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSaveStock = async (variantId: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    const draft = stockDrafts[variantId] ?? { qty: "0", isAvailable: true };
    setError("");
    setSuccess("");
    setSavingVariantId(variantId);
    try {
      const updated = await marketplaceApi.upsertStock(token, {
        productVariantId: variantId,
        quantityOnHand: Math.max(0, Number(draft.qty) || 0),
        isAvailable: draft.isAvailable,
      });
      setInventoryMap((prev) => ({ ...prev, [variantId]: updated }));
      setSuccess(`Inventory updated: ${updated.availableStock} available.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update inventory");
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleAddExtraVariant = async (event: FormEvent, productId: string) => {
    event.preventDefault();
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    setSuccess("");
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
      setSuccess(`Added variant "${createdVariant.name}".`);
      await loadMarketplaceData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add variant");
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleDeleteProduct = async (productId: string, name: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;
    setError("");
    try {
      await marketplaceApi.deleteProduct(token, productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setSuccess(`Deleted product "${name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete product");
    }
  };

  if (!user) return null;

  return (
    <DashboardTemplate
      title={shop ? `${shop.shopName} — Store Console` : "Complete Your Shop Profile"}
      subtitle="Manage your store details, operating hours, product variants, and live inventory."
      user={user}
      onSignOut={handleSignOut}
    >
      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {shop && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-subtle p-4 mb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge
              tone={
                shop.status === "APPROVED"
                  ? "primary"
                  : shop.status === "PENDING"
                    ? "accent"
                    : "subtle"
              }
            >
              Approval: {shop.status}
            </Badge>
            <Badge tone={shop.isOpen ? "primary" : "subtle"}>
              {shop.isOpen ? "Open Now" : "Closed"}
            </Badge>
            <span className="font-body text-body-sm text-on-surface-muted">
              Hours: {shop.operatingHours}
            </span>
          </div>

          <Button variant="secondary" fullWidth={false} onClick={() => void handleToggleShopOpen()}>
            {shop.isOpen ? "Mark Shop Closed" : "Mark Shop Open"}
          </Button>
        </div>
      )}

      {shop?.status === "PENDING" && (
        <div className="rounded-lg border border-accent bg-surface-subtle p-4 mb-6">
          <p className="font-body text-body-md text-on-surface">
            Your shop is waiting for Admin approval. Log into{" "}
            <strong className="text-primary">/admin/shops</strong> to approve it, then click Refresh
            below to unlock Product &amp; Inventory CRUD!
          </p>
          <Button
            variant="secondary"
            fullWidth={false}
            className="mt-3"
            isLoading={loading}
            onClick={() => void loadMarketplaceData()}
          >
            Check Approval Status
          </Button>
        </div>
      )}

      {/* Shop Profile Form */}
      <form
        onSubmit={handleSaveShop}
        className="rounded-xl border border-outline-variant bg-surface-subtle p-5 mb-8 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-title-md text-on-surface-card">
            1. Shop Profile, Hours &amp; Delivery Settings
          </h2>
          {storefrontImageUrl && (
            <img
              src={storefrontImageUrl}
              alt="Shop storefront"
              className="h-12 w-12 rounded-md object-cover border border-outline-variant"
            />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            placeholder="Shop Name"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="Category (e.g., organic)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="Operating Hours (e.g., 08:00 AM - 09:00 PM)"
            value={operatingHours}
            onChange={(e) => setOperatingHours(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="Phone (10-15 digits)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            type="email"
            placeholder="Shop Email"
            value={shopEmail}
            onChange={(e) => setShopEmail(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="Complete Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="District"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="State"
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            required
            placeholder="6-digit PIN Code"
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            type="number"
            min="0"
            placeholder="Min Order (₹)"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <input
            type="number"
            min="0"
            placeholder="Delivery Fee (₹)"
            value={deliveryFee}
            onChange={(e) => setDeliveryFee(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2.5 font-body text-body-md"
          />
          <label className="flex items-center gap-2 rounded-md border border-dashed border-outline-variant bg-surface-card px-3.5 py-2 cursor-pointer font-label text-label-sm text-primary">
            <MaterialIcon name="upload" />
            <span>{uploadingImage ? "Uploading..." : "Upload Store Photo"}</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => void handleImageUpload(e, "shops", setStorefrontImageUrl)}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-5 font-body text-body-md">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
              />
              <span>Delivery Available</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pickupAvailable}
                onChange={(e) => setPickupAvailable(e.target.checked)}
              />
              <span>Store Pickup Available</span>
            </label>
          </div>

          <Button type="submit" fullWidth={false} isLoading={savingShop}>
            {shop ? "Save Shop Profile" : "Submit Shop for Approval"}
          </Button>
        </div>
      </form>

      {/* Product & Inventory CRUD (Unlocked after Admin Approval) */}
      {shop?.status === "APPROVED" && (
        <div className="flex flex-col gap-6">
          <form
            onSubmit={handleCreateProduct}
            className="rounded-xl border border-outline-variant bg-surface-subtle p-5 flex flex-col gap-4"
          >
            <h2 className="font-headline text-title-md text-on-surface-card">
              2. Add New Grocery Product + Variant + Stock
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
              <label className="flex items-center gap-2 rounded-md border border-dashed border-outline-variant bg-surface-card px-3.5 py-2 cursor-pointer font-label text-label-sm text-primary">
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

          {/* Products & Variants Inventory Table */}
          <div className="flex flex-col gap-4">
            <h2 className="font-headline text-title-md text-on-surface-card">
              3. My Products &amp; Live Inventory ({products.length})
            </h2>

            {products.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">
                No products added yet. Use the form above to add your first grocery item!
              </p>
            ) : (
              products.map((product) => (
                <article
                  key={product.id}
                  className="rounded-xl border border-outline-variant bg-surface-card p-5 flex flex-col gap-4 shadow-sm"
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
                        <div className="h-14 w-14 rounded-lg bg-primary-container text-primary flex items-center justify-center">
                          <MaterialIcon name="inventory" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-headline text-title-md text-on-surface-card">
                            {product.name}
                          </h3>
                          <Badge tone="subtle">{product.categoryName}</Badge>
                        </div>
                        {product.description && (
                          <p className="font-body text-body-sm text-on-surface-muted mt-0.5">
                            {product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        fullWidth={false}
                        onClick={() =>
                          setAddingVariantProductId(
                            addingVariantProductId === product.id ? null : product.id,
                          )
                        }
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

                  {addingVariantProductId === product.id && (
                    <form
                      onSubmit={(e) => void handleAddExtraVariant(e, product.id)}
                      className="grid grid-cols-1 sm:grid-cols-6 gap-2 rounded-lg bg-surface-subtle p-3 border border-outline-variant"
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
                        isAvailable: inv?.isAvailable ?? true,
                      };

                      return (
                        <div
                          key={variant.id}
                          className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-lg bg-surface-subtle p-3 border border-outline-variant"
                        >
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-label text-label-md text-on-surface-card">
                              {variant.name}
                            </span>
                            <Badge tone="subtle">{variant.sku}</Badge>
                            <span className="font-label text-label-md text-primary">
                              ₹{variant.price} / {variant.unit}
                            </span>
                            {inv?.isLowStock && <Badge tone="accent">Low Stock</Badge>}
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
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
                              onClick={() => void handleSaveStock(variant.id)}
                            >
                              Save Stock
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
    </DashboardTemplate>
  );
}
