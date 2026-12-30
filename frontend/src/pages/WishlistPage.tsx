import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { DashboardTemplate } from "../components/templates/DashboardTemplate";
import type { PublicUser } from "../types/identity";
import type { WishlistDto } from "../types/marketplace";

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

export function WishlistPage() {
  const navigate = useNavigate();
  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [wishlist, setWishlist] = useState<WishlistDto | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchWishlist = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "CUSTOMER") {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [wl, cart] = await Promise.all([
        marketplaceApi.getWishlist(token),
        marketplaceApi.getCart(token),
      ]);
      setWishlist(wl);
      setCartCount(cart.itemCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wishlist");
    } finally {
      setLoading(false);
    }
  }, [navigate, user]);

  useEffect(() => {
    void fetchWishlist();
  }, [fetchWishlist]);

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  const handleMoveToCart = async (variantId: string, name: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    setSuccess("");
    setBusyId(variantId);
    try {
      const cart = await marketplaceApi.addToCart(token, variantId, 1);
      const updatedWl = await marketplaceApi.removeFromWishlist(token, variantId);
      setCartCount(cart.itemCount);
      setWishlist(updatedWl);
      setSuccess(`Moved "${name}" to cart!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not move to cart");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (variantId: string) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    setBusyId(variantId);
    try {
      const updated = await marketplaceApi.removeFromWishlist(token, variantId);
      setWishlist(updated);
      setSuccess("Removed from wishlist.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove item");
    } finally {
      setBusyId(null);
    }
  };

  if (!user) return null;

  return (
    <DashboardTemplate
      title="Your Saved Wishlist"
      subtitle="Save favorite grocery items and move them straight to cart anytime."
      user={user}
      cartCount={cartCount}
      onSignOut={handleSignOut}
    >
      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {loading ? (
        <p className="font-body text-body-md text-on-surface-muted">Loading wishlist...</p>
      ) : !wishlist || wishlist.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-10 text-center flex flex-col items-center gap-4">
          <MaterialIcon name="favorite" className="text-primary" />
          <p className="font-body text-body-lg text-on-surface-muted">
            No items saved in your wishlist yet.
          </p>
          <Link to="/dashboard">
            <Button fullWidth={false}>Explore Groceries</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wishlist.items.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Badge tone={item.isAvailable ? "primary" : "accent"}>
                    {item.isAvailable ? `In Stock (${item.availableStock})` : "Out of Stock"}
                  </Badge>
                  <span className="font-headline text-title-md text-primary">
                    ₹{item.unitPrice}
                  </span>
                </div>
                <h2 className="font-headline text-title-md text-on-surface-card">
                  {item.productName}
                </h2>
                <p className="font-body text-body-sm text-on-surface-muted">
                  {item.variantName} ({item.unit}) · {item.shopName}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-outline-variant">
                <Button
                  disabled={!item.isAvailable || busyId === item.productVariantId}
                  isLoading={busyId === item.productVariantId}
                  onClick={() => void handleMoveToCart(item.productVariantId, item.productName)}
                >
                  Move to Cart
                </Button>
                <Button
                  variant="secondary"
                  fullWidth={false}
                  disabled={busyId === item.productVariantId}
                  onClick={() => void handleRemove(item.productVariantId)}
                >
                  <MaterialIcon name="delete" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </DashboardTemplate>
  );
}
