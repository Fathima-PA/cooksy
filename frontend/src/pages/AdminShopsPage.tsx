import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { marketplaceApi } from "../api/marketplace-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { AdminTemplate } from "../components/templates/AdminTemplate";
import type { PaginationMeta } from "../types/identity";
import type { ShopDto, ShopStatus } from "../types/marketplace";

const STATUS_BADGE: Record<ShopStatus, "primary" | "accent" | "subtle"> = {
  APPROVED: "primary",
  PENDING: "accent",
  REJECTED: "subtle",
};

export function AdminShopsPage() {
  const navigate = useNavigate();
  const [shops, setShops] = useState<ShopDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchShops = useCallback(async () => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await marketplaceApi.adminListShops(token, {
        page: 1,
        limit: 20,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setShops(result.items);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shops");
    } finally {
      setLoading(false);
    }
  }, [navigate, statusFilter, search]);

  useEffect(() => {
    void fetchShops();
  }, [fetchShops]);

  const handleStatusUpdate = async (
    shopId: string,
    nextStatus: "APPROVED" | "REJECTED",
    reason?: string,
  ) => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) return;

    setError("");
    setSuccess("");
    setActionId(shopId);
    try {
      const updated = await marketplaceApi.adminUpdateShopStatus(
        token,
        shopId,
        nextStatus,
        reason?.trim() || undefined,
      );
      setShops((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setRejectingId(null);
      setRejectionReason("");
      setSuccess(`Shop "${updated.shopName}" marked as ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update shop status");
    } finally {
      setActionId(null);
    }
  };

  const pendingCount = shops.filter((s) => s.status === "PENDING").length;
  const approvedCount = shops.filter((s) => s.status === "APPROVED").length;

  return (
    <AdminTemplate
      title="Shop Approvals"
      subtitle="Verify registered grocery shops, operating hours, and documents before they go live."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Total Matching Shops</p>
          <p className="font-headline text-headline-md text-primary mt-1">{pagination.total}</p>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Pending Approval</p>
          <p className="font-headline text-headline-md text-accent mt-1">{pendingCount}</p>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Approved Live</p>
          <p className="font-headline text-headline-md text-on-surface-card mt-1">
            {approvedCount}
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={success} />

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1 flex items-center">
          <MaterialIcon
            name="search"
            className="pointer-events-none absolute left-3.5 z-10 text-on-surface-muted"
          />
          <input
            type="text"
            placeholder="Search by shop name, owner, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-outline-variant bg-surface-card py-2.5 pl-11 pr-4 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <select
          aria-label="Filter by approval status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-outline-variant bg-surface-card py-2.5 pl-4 pr-9 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <Button
          variant="secondary"
          fullWidth={false}
          isLoading={loading}
          onClick={() => void fetchShops()}
        >
          Refresh
        </Button>
      </div>

      {shops.length === 0 ? (
        <div className="rounded-lg border border-dashed border-outline-variant p-8 text-center">
          <p className="font-body text-body-md text-on-surface-muted">
            No shops registered yet matching your filter.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {shops.map((shop) => (
            <article
              key={shop.id}
              className="rounded-lg border border-outline-variant bg-surface-subtle p-5 flex flex-col gap-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-title-md text-on-surface-card">
                      {shop.shopName}
                    </h2>
                    <Badge tone={STATUS_BADGE[shop.status]}>{shop.status}</Badge>
                    <Badge tone="subtle">{shop.category}</Badge>
                  </div>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Owner: <strong className="text-on-surface">{shop.ownerName}</strong> (
                    {shop.email}
                    {" · "}
                    {shop.phone})
                  </p>
                  <p className="font-body text-body-sm text-on-surface-muted">
                    {shop.address}, {shop.district}, {shop.state} - {shop.pincode}
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 font-body text-body-sm text-on-surface-muted">
                    <span>Hours: {shop.operatingHours}</span>
                    <span>Min Order: ₹{shop.minOrderAmount}</span>
                    <span>Delivery Fee: ₹{shop.deliveryFee}</span>
                    <span>
                      {shop.deliveryAvailable ? "Delivery" : ""}
                      {shop.deliveryAvailable && shop.pickupAvailable ? " & " : ""}
                      {shop.pickupAvailable ? "Pickup" : ""}
                    </span>
                  </div>
                  {shop.rejectionReason && (
                    <p className="font-body text-body-sm text-error">
                      Rejection reason: {shop.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {shop.status !== "APPROVED" && (
                    <Button
                      fullWidth={false}
                      isLoading={actionId === shop.id}
                      onClick={() => void handleStatusUpdate(shop.id, "APPROVED")}
                    >
                      <MaterialIcon name="check_circle" />
                      <span>Approve</span>
                    </Button>
                  )}
                  {shop.status !== "REJECTED" && (
                    <Button
                      variant="secondary"
                      fullWidth={false}
                      disabled={actionId === shop.id}
                      onClick={() => {
                        setRejectingId(rejectingId === shop.id ? null : shop.id);
                        setRejectionReason("");
                      }}
                    >
                      <MaterialIcon name="close" />
                      <span>Reject</span>
                    </Button>
                  )}
                </div>
              </div>

              {rejectingId === shop.id && (
                <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-outline-variant">
                  <input
                    type="text"
                    placeholder="Enter reason for rejection (e.g., unclear trade license)..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="flex-1 rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                  <Button
                    fullWidth={false}
                    isLoading={actionId === shop.id}
                    onClick={() => void handleStatusUpdate(shop.id, "REJECTED", rejectionReason)}
                  >
                    Confirm Reject
                  </Button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </AdminTemplate>
  );
}
