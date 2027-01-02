import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AdminTemplate } from "../components/templates/AdminTemplate";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { CategoryDto, ShopDto } from "../types/marketplace";

type Timeframe = "daily" | "weekly" | "monthly";

interface ActivityEntry {
  id: string;
  icon: string;
  tone: "primary" | "subtle";
  text: string;
  timestamp: string;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return "Recently";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)} min${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [dateRange, setDateRange] = useState("30d");
  const [timeframe, setTimeframe] = useState<Timeframe>("weekly");
  const [loading, setLoading] = useState(true);
  const [actionShopId, setActionShopId] = useState<string | null>(null);

  const [customerCount, setCustomerCount] = useState(0);
  const [shopkeeperCount, setShopkeeperCount] = useState(0);
  const [totalUsersCount, setTotalUsersCount] = useState(0);
  const [totalShopsCount, setTotalShopsCount] = useState(0);
  const [approvedShopsCount, setApprovedShopsCount] = useState(0);
  const [rejectedShopsCount, setRejectedShopsCount] = useState(0);
  const [pendingShopsCount, setPendingShopsCount] = useState(0);
  const [productCount, setProductCount] = useState(0);
  const [categories, setCategories] = useState<CategoryDto[]>([]);

  const [recentUsers, setRecentUsers] = useState<PublicUser[]>([]);
  const [recentShops, setRecentShops] = useState<ShopDto[]>([]);
  const [pendingShops, setPendingShops] = useState<ShopDto[]>([]);

  const loadOverview = useCallback(async () => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    setLoading(true);
    try {
      const [
        allUsersRes,
        customersRes,
        shopkeepersRes,
        allShopsRes,
        pendingShopsRes,
        approvedShopsRes,
        rejectedShopsRes,
        productsRes,
        categoriesList,
      ] = await Promise.all([
        identityApi.listUsers(token, { page: 1, limit: 10 }),
        identityApi.listUsers(token, { page: 1, limit: 1, role: "CUSTOMER" }),
        identityApi.listUsers(token, { page: 1, limit: 1, role: "SHOPKEEPER" }),
        marketplaceApi.adminListShops(token, { page: 1, limit: 10 }),
        marketplaceApi.adminListShops(token, { page: 1, limit: 6, status: "PENDING" }),
        marketplaceApi.adminListShops(token, { page: 1, limit: 1, status: "APPROVED" }),
        marketplaceApi.adminListShops(token, { page: 1, limit: 1, status: "REJECTED" }),
        marketplaceApi.searchProducts({ page: 1, limit: 1 }),
        marketplaceApi.listCategories(),
      ]);

      setTotalUsersCount(allUsersRes.pagination.total);
      setRecentUsers(allUsersRes.users);
      setCustomerCount(customersRes.pagination.total);
      setShopkeeperCount(shopkeepersRes.pagination.total);

      setTotalShopsCount(allShopsRes.pagination.total);
      setRecentShops(allShopsRes.items);
      setPendingShopsCount(pendingShopsRes.pagination.total);
      setPendingShops(pendingShopsRes.items);
      setApprovedShopsCount(approvedShopsRes.pagination.total);
      setRejectedShopsCount(rejectedShopsRes.pagination.total);

      setProductCount(productsRes.pagination.total);
      setCategories(categoriesList);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load admin overview", "error");
    } finally {
      setLoading(false);
    }
  }, [navigate, showToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleQuickApprove = async (shop: ShopDto) => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) return;
    setActionShopId(shop.id);
    try {
      await marketplaceApi.adminUpdateShopStatus(token, shop.id, "APPROVED");
      showToast(`"${shop.shopName}" approved and now live.`, "success");
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to approve shop", "error");
    } finally {
      setActionShopId(null);
    }
  };

  const activityFeed = useMemo<ActivityEntry[]>(() => {
    const userEntries: ActivityEntry[] = recentUsers.map((u) => ({
      id: `u-${u.id}`,
      icon: "person_add",
      tone: "primary",
      text: `New ${u.role.toLowerCase().replace("_", " ")} registered: ${u.fullName}`,
      timestamp: u.createdAt,
    }));

    const shopEntries: ActivityEntry[] = recentShops.map((s) => ({
      id: `s-${s.id}`,
      icon: s.status === "APPROVED" ? "verified" : "storefront",
      tone: s.status === "APPROVED" ? "primary" : "subtle",
      text:
        s.status === "APPROVED"
          ? `Shop approved: ${s.shopName}`
          : `Shop submitted for review: ${s.shopName}`,
      timestamp: s.createdAt,
    }));

    return [...userEntries, ...shopEntries]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [recentUsers, recentShops]);

  const maxBarValue = Math.max(
    1,
    customerCount,
    shopkeeperCount,
    approvedShopsCount,
    pendingShopsCount,
    rejectedShopsCount,
    productCount,
  );

  const barHeight = (value: number) => Math.max(10, Math.round((value / maxBarValue) * 140));

  return (
    <AdminTemplate title="Dashboard Overview">
      {/* Welcome Section & Controls */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            Welcome back, Admin!
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Here&apos;s what&apos;s happening across Cooksy today.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <label htmlFor="admin-date-range" className="sr-only">
            Select date range
          </label>
          <select
            id="admin-date-range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">This Year</option>
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary transition-colors disabled:opacity-60"
          >
            <MaterialIcon name="refresh" className="h-4 w-4" />
            <span>{loading ? "Loading..." : "Refresh"}</span>
          </button>
        </div>
      </section>

      {/* 6 KPI Summary Cards */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
      >
        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Customers
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {customerCount}
            </span>
            <Link
              to="/admin/users?role=CUSTOMER"
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
            >
              <span>View customers ({totalUsersCount} total users)</span>
            </Link>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-secondary-container/70 text-light-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="group" />
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Shopkeepers
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {shopkeeperCount}
            </span>
            <Link
              to="/admin/users?role=SHOPKEEPER"
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
            >
              <span>Manage shopkeeper accounts</span>
            </Link>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-secondary-container/70 text-light-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="badge" />
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Total Registered Shops
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {totalShopsCount}
            </span>
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary tabular-nums">
              <MaterialIcon name="check_circle" className="h-4 w-4" />
              {approvedShopsCount} approved live
            </span>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-secondary-container/70 text-light-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="storefront" />
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Active Catalog Products
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {productCount}
            </span>
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary tabular-nums">
              <MaterialIcon name="category" className="h-4 w-4" />
              Across {categories.length} grocery categories
            </span>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-secondary-container/70 text-light-primary flex items-center justify-center shrink-0">
            <MaterialIcon name="inventory_2" />
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Orders &amp; Revenue
            </span>
            <span className="font-headline text-headline-md text-light-on-surface mt-1">
              Unlocks Week 3
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Checkout &amp; Payment Service scheduled next
            </span>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0">
            <MaterialIcon name="payments" />
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-5 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Pending Shop Approvals
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {pendingShopsCount}
            </span>
            <Link
              to="/admin/shops"
              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
            >
              <MaterialIcon name="schedule" className="h-4 w-4" />
              <span>{pendingShopsCount > 0 ? "Review verification queue" : "All caught up"}</span>
            </Link>
          </div>
          <div className="w-10 h-10 rounded-md bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0">
            <MaterialIcon name="pending_actions" />
          </div>
        </article>
      </section>

      {/* Revenue & Marketplace Overview Charts */}
      <section
        aria-label="Marketplace analytics"
        className="grid grid-cols-1 xl:grid-cols-12 gap-6"
      >
        <article className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-title-md text-light-on-surface">
                  Revenue Overview
                </h2>
                <span className="px-2 py-0.5 rounded bg-light-surface-container font-label text-[11px] text-light-on-surface-variant">
                  Week 3
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Marketplace payment &amp; order revenue stream activates once Week 3 Checkout
                launches
              </p>
            </div>

            <fieldset
              aria-label="Revenue timeframe"
              className="inline-flex rounded-md bg-light-surface-container-low p-1 border border-light-outline-variant/50"
            >
              {(["daily", "weekly", "monthly"] as const).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTimeframe(period)}
                  className={`px-3 py-1 rounded-sm font-label text-label-sm capitalize ${
                    timeframe === period
                      ? "bg-light-surface-container-lowest text-light-primary shadow-sm"
                      : "text-light-on-surface-variant hover:text-light-on-surface"
                  }`}
                >
                  {period}
                </button>
              ))}
            </fieldset>
          </div>

          <div className="w-full rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-low/60 p-8 flex flex-col items-center justify-center text-center gap-2 min-h-[210px]">
            <MaterialIcon name="analytics" className="h-9 w-9 text-light-primary" />
            <p className="font-label text-label-lg text-light-on-surface">
              Revenue Analytics Ready for Week 3
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant max-w-md">
              Live daily, weekly, and monthly GMV charts will populate automatically from Payment
              &amp; Order events ({dateRange} view selected).
            </p>
          </div>
        </article>

        {/* Live Platform Distribution Bar Chart */}
        <article className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Live Platform Breakdown
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Verified database counts across services
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary">
              <span className="w-2.5 h-2.5 rounded-sm bg-light-primary" />
              Live DB
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 420 220" className="w-full h-52" role="img">
              <title>Live platform counts bar chart</title>
              <line x1="24" y1="24" x2="404" y2="24" stroke="#E6E9E4" strokeWidth="1" />
              <line x1="24" y1="80" x2="404" y2="80" stroke="#E6E9E4" strokeWidth="1" />
              <line x1="24" y1="136" x2="404" y2="136" stroke="#E6E9E4" strokeWidth="1" />
              <line x1="24" y1="184" x2="404" y2="184" stroke="#BFC9C0" strokeWidth="1" />

              {[
                { x: 46, label: "Customers", value: customerCount, fill: "#004528" },
                { x: 112, label: "Keepers", value: shopkeeperCount, fill: "#155E3B" },
                { x: 178, label: "Approved", value: approvedShopsCount, fill: "#4A6453" },
                { x: 244, label: "Pending", value: pendingShopsCount, fill: "#89938B" },
                { x: 310, label: "Products", value: productCount, fill: "#004528" },
              ].map((bar) => {
                const h = barHeight(bar.value);
                const y = 184 - h;
                return (
                  <g key={bar.label}>
                    <rect x={bar.x} y={y} width="32" height={h} rx="4" fill={bar.fill} />
                    <text
                      x={bar.x + 16}
                      y={y - 6}
                      textAnchor="middle"
                      fill="#191C19"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {bar.value}
                    </text>
                    <text x={bar.x + 16} y="204" textAnchor="middle" fill="#404942" fontSize="11">
                      {bar.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </article>
      </section>

      {/* Recent Orders Section (Week 3) */}
      <section
        aria-labelledby="recent-orders-heading"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2
              id="recent-orders-heading"
              className="font-headline text-title-md text-light-on-surface"
            >
              Recent Orders
            </h2>
            <span className="px-2 py-0.5 rounded bg-light-surface-container font-label text-[11px] text-light-on-surface-variant">
              Week 3
            </span>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Checkout &amp; Order Service launches next
          </span>
        </div>

        <div className="p-6 text-center font-body text-body-md text-light-on-surface-variant">
          No platform orders yet — live customer order tracking and settlement monitoring activate
          in Week 3.
        </div>
      </section>

      {/* Pending Shop Approvals & Recent Platform Activity */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <article
          aria-labelledby="pending-approvals-heading"
          className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between gap-4">
            <h2
              id="pending-approvals-heading"
              className="font-headline text-title-md text-light-on-surface"
            >
              Pending Shop Approvals
            </h2>
            <Link
              to="/admin/shops"
              className="font-label text-label-md text-light-primary hover:underline"
            >
              Review queue
            </Link>
          </div>

          <div className="overflow-x-auto">
            {pendingShops.length === 0 ? (
              <div className="p-8 text-center font-body text-body-md text-light-on-surface-variant">
                No shops awaiting approval right now.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant/60">
                    <th className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Shop Name
                    </th>
                    <th className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Shopkeeper
                    </th>
                    <th className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Submitted
                    </th>
                    <th className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="px-5 py-3 font-label text-label-sm text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/50 font-body text-body-md">
                  {pendingShops.map((shop) => (
                    <tr key={shop.id}>
                      <td className="px-5 py-3.5 text-light-on-surface font-medium">
                        {shop.shopName}
                      </td>
                      <td className="px-5 py-3.5 text-light-on-surface-variant">
                        {shop.ownerName}
                      </td>
                      <td className="px-5 py-3.5 text-light-on-surface-variant tabular-nums">
                        {new Date(shop.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                          Pending Review
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={actionShopId === shop.id}
                            onClick={() => void handleQuickApprove(shop)}
                            className="px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container disabled:opacity-60"
                          >
                            {actionShopId === shop.id ? "..." : "Approve"}
                          </button>
                          <Link
                            to="/admin/shops"
                            className="px-2.5 py-1.5 rounded-md border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary"
                          >
                            Review
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </article>

        {/* Recent Platform Activity */}
        <article
          aria-labelledby="platform-activity-heading"
          className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg shadow-sm p-6 flex flex-col gap-4"
        >
          <h2
            id="platform-activity-heading"
            className="font-headline text-title-md text-light-on-surface"
          >
            Recent Platform Activity
          </h2>

          {activityFeed.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              No recent platform events yet.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-light-outline-variant/50">
              {activityFeed.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span
                    className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                      item.tone === "primary"
                        ? "bg-light-secondary-container/70 text-light-primary"
                        : "bg-light-surface-container text-light-on-surface-variant"
                    }`}
                  >
                    <MaterialIcon name={item.icon} className="h-4 w-4" />
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-body text-body-md text-light-on-surface">
                      {item.text}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </AdminTemplate>
  );
}
