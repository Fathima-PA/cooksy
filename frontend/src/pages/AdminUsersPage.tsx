import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { UsersTable } from "../components/organisms/UsersTable";
import { AdminTemplate } from "../components/templates/AdminTemplate";
import type { PaginationMeta, PublicUser } from "../types/identity";

export function AdminUsersPage() {
  const navigate = useNavigate();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const roleParam = searchParams.get("role") ?? "";
  const [isEmailVerified, setIsEmailVerified] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setRole(roleParam);
    setPage(1);
  }, [roleParam]);
  const fetchUsers = useCallback(async () => {
    const token = localStorage.getItem("cooksy_admin_token");
    if (!token) {
      navigate("/admin/login", { replace: true });
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await identityApi.listUsers(token, {
        page,
        limit: 10,
        search: search.trim() || undefined,
        role: role || undefined,
        isEmailVerified: isEmailVerified || undefined,
      });
      setUsers(result.users);
      setPagination(result.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [navigate, page, search, role, isEmailVerified]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  return (
    <AdminTemplate
      title="Users Management"
      subtitle="View and filter Customers, Shopkeepers, Delivery Partners, and Admins stored in PostgreSQL."
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Total Matching Users</p>
          <p className="font-headline text-headline-md text-primary mt-1">{pagination.total}</p>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Showing on Page</p>
          <p className="font-headline text-headline-md text-on-surface-card mt-1">{users.length}</p>
        </div>
        <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4">
          <p className="font-label text-label-sm text-on-surface-muted">Auth Verification</p>
          <p className="font-headline text-title-md text-on-surface-card mt-1">
            Keycloak RS256 JWKS
          </p>
        </div>
      </div>

      <AlertBanner type="error" message={error} />

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1 flex items-center">
          <MaterialIcon
            name="search"
            className="pointer-events-none absolute left-3.5 z-10 text-on-surface-muted"
          />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="w-full rounded-md border border-outline-variant bg-surface-card py-2.5 pl-11 pr-4 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            const nextRole = e.target.value;
            setPage(1);
            setRole(nextRole);
            setSearchParams(nextRole ? { role: nextRole } : {}, { replace: true });
          }}
          className="rounded-md border border-outline-variant bg-surface-card py-2.5 pl-4 pr-9 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">All Roles</option>
          <option value="CUSTOMER">Customer</option>
          <option value="SHOPKEEPER">Shopkeeper</option>
          <option value="DELIVERY_PARTNER">Delivery Partner</option>
          <option value="ADMIN">Admin</option>
        </select>

        <select
          aria-label="Filter by email verification"
          value={isEmailVerified}
          onChange={(e) => {
            setPage(1);
            setIsEmailVerified(e.target.value);
          }}
          className="rounded-md border border-outline-variant bg-surface-card py-2.5 pl-4 pr-9 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          <option value="">All Status</option>
          <option value="true">Verified</option>
          <option value="false">Pending</option>
        </select>

        <Button
          variant="secondary"
          fullWidth={false}
          isLoading={loading}
          onClick={() => void fetchUsers()}
        >
          Refresh
        </Button>
      </div>

      <UsersTable users={users} />

      <div className="flex items-center justify-between gap-4 mt-6 pt-4 border-t border-outline-variant">
        <span className="font-body text-body-sm text-on-surface-muted">
          Page {pagination.page} of {pagination.totalPages}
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
    </AdminTemplate>
  );
}
