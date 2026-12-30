import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { DashboardTemplate } from "../components/templates/DashboardTemplate";
import type { PublicUser } from "../types/identity";
import type { CartDto } from "../types/marketplace";

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

export function CartPage() {
  const navigate = useNavigate();
  const [user] = useState<PublicUser | null>(() => readStoredUser());
  const [cart, setCart] = useState<CartDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchCart = useCallback(async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user || user.role !== "CUSTOMER") {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await marketplaceApi.getCart(token);
      setCart(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cart");
    } finally {
      setLoading(false);
    }
  }, [navigate, user]);

  useEffect(() => {
    void fetchCart();
  }, [fetchCart]);

  const handleSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  const handleUpdateQty = async (variantId: string, nextQty: number) => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    setSuccess("");
    setBusyId(variantId);
    try {
      const updated = await marketplaceApi.updateCartItem(token, variantId, nextQty);
      setCart(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update quantity");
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
      const updated = await marketplaceApi.removeFromCart(token, variantId);
      setCart(updated);
      setSuccess("Item removed from cart.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove item");
    } finally {
      setBusyId(null);
    }
  };

  const handleClear = async () => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token) return;

    setError("");
    try {
      const cleared = await marketplaceApi.clearCart(token);
      setCart(cleared);
      setSuccess("Cart cleared.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear cart");
    }
  };

  if (!user) return null;

  return (
    <DashboardTemplate
      title="Your Shopping Cart"
      subtitle="Live stock checked from Inventory Service (max 5 units per item)."
      user={user}
      cartCount={cart?.itemCount ?? 0}
      onSignOut={handleSignOut}
    >
      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      {loading ? (
        <p className="font-body text-body-md text-on-surface-muted">Loading cart...</p>
      ) : !cart || cart.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-outline-variant p-10 text-center flex flex-col items-center gap-4">
          <MaterialIcon name="shopping_cart" className="text-primary" />
          <p className="font-body text-body-lg text-on-surface-muted">Your cart is empty.</p>
          <Link to="/dashboard">
            <Button fullWidth={false}>Browse Groceries</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-3">
            {cart.items.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  {item.productImageUrl ? (
                    <img
                      src={item.productImageUrl}
                      alt={item.productName}
                      className="h-16 w-16 rounded-lg object-cover border border-outline-variant"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-lg bg-primary-container text-primary flex items-center justify-center">
                      <MaterialIcon name="inventory" />
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-headline text-title-md text-on-surface-card">
                        {item.productName}
                      </h2>
                      {!item.isAvailable && <Badge tone="accent">Stock / Availability Issue</Badge>}
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted">
                      {item.variantName} ({item.unit}) · {item.shopName}
                    </p>
                    <p className="font-label text-label-md text-primary mt-1">
                      ₹{item.unitPrice} each · Available stock: {item.availableStock}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center rounded-md border border-outline-variant bg-surface-card">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={busyId === item.productVariantId}
                      onClick={() => void handleUpdateQty(item.productVariantId, item.quantity - 1)}
                      className="p-2 hover:bg-surface-subtle"
                    >
                      <MaterialIcon name="remove" />
                    </button>
                    <span className="px-3 font-label text-label-md tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={busyId === item.productVariantId || item.quantity >= 5}
                      onClick={() => void handleUpdateQty(item.productVariantId, item.quantity + 1)}
                      className="p-2 hover:bg-surface-subtle disabled:opacity-40"
                    >
                      <MaterialIcon name="add" />
                    </button>
                  </div>

                  <span className="font-headline text-title-md text-on-surface-card w-20 text-right">
                    ₹{item.lineTotal}
                  </span>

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

          <aside className="rounded-xl border border-outline-variant bg-surface-subtle p-5 h-fit flex flex-col gap-4">
            <h2 className="font-headline text-title-md text-on-surface-card">Order Summary</h2>
            <div className="flex justify-between font-body text-body-md">
              <span className="text-on-surface-muted">Total Items</span>
              <span>{cart.itemCount}</span>
            </div>
            <div className="flex justify-between font-body text-body-md">
              <span className="text-on-surface-muted">Subtotal</span>
              <span>₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between font-headline text-title-md border-t border-outline-variant pt-3">
              <span>Total</span>
              <span className="text-primary">₹{cart.totalAmount}</span>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted">
              Checkout (18% tax, delivery fee &amp; Razorpay payment) arrives in Week 3.
            </p>
            <Button variant="secondary" onClick={() => void handleClear()}>
              Clear Cart
            </Button>
            <Link to="/dashboard" className="text-center font-label text-label-md text-primary">
              ← Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </DashboardTemplate>
  );
}
