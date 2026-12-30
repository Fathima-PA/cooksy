import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Badge } from "../atoms/Badge";
import { Button } from "../atoms/Button";
import { CooksyLogo } from "../atoms/CooksyLogo";
import { MaterialIcon } from "../atoms/MaterialIcon";

interface AdminTemplateProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AdminTemplate({ title, subtitle, children }: AdminTemplateProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleAdminSignOut = () => {
    localStorage.removeItem("cooksy_admin_token");
    navigate("/admin/login");
  };

  const navItemClass = (active: boolean) =>
    active
      ? "flex items-center gap-3 rounded-md bg-primary px-3.5 py-2.5 font-label text-label-md text-on-primary"
      : "flex items-center gap-3 rounded-md px-3.5 py-2.5 font-label text-label-md text-primary-container/80 hover:bg-primary/40 hover:text-on-primary transition-colors";

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-surface">
      <aside className="w-full md:w-64 shrink-0 bg-on-primary-container text-on-primary flex flex-col justify-between p-6">
        <div className="flex flex-col gap-8">
          <Link to="/admin/users" className="no-underline">
            <CooksyLogo tone="light" />
          </Link>

          <nav aria-label="Admin navigation" className="flex flex-col gap-2">
            <span className="font-label text-label-sm text-primary-container/75 px-3 mb-1">
              ADMIN CONSOLE
            </span>
            <Link to="/admin/users" className={navItemClass(location.pathname === "/admin/users")}>
              <MaterialIcon name="groups" />
              <span>Users Management</span>
            </Link>
            <Link to="/admin/shops" className={navItemClass(location.pathname === "/admin/shops")}>
              <MaterialIcon name="storefront" />
              <span>Shop Approvals</span>
            </Link>
            <div className="flex items-center justify-between rounded-md px-3.5 py-2.5 font-label text-label-md text-primary-container/60">
              <span className="flex items-center gap-3">
                <MaterialIcon name="verified_user" />
                <span>Delivery KYC</span>
              </span>
              <span className="text-body-sm">Week 3</span>
            </div>
          </nav>
        </div>

        <div className="pt-6 border-t border-on-primary/15 flex flex-col gap-3 mt-8">
          <Link
            to="/login"
            className="flex items-center gap-2 font-label text-label-md text-primary-container hover:text-on-primary transition-colors"
          >
            <MaterialIcon name="arrow_back" />
            <span>Customer Sign In</span>
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-surface-card border-b border-outline-variant px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Badge tone="primary">Admin Protected</Badge>
            <span className="font-body text-body-sm text-on-surface-muted hidden sm:inline">
              Realm: cooksy
            </span>
          </div>
          <Button variant="secondary" fullWidth={false} onClick={handleAdminSignOut}>
            <MaterialIcon name="logout" />
            <span>Admin Sign Out</span>
          </Button>
        </header>

        <main className="p-6 sm:p-8 flex-1">
          <div className="mb-6">
            <h1 className="font-headline text-headline-lg text-on-surface-card">{title}</h1>
            {subtitle && (
              <p className="font-body text-body-md text-on-surface-muted mt-1">{subtitle}</p>
            )}
          </div>
          <section className="rounded-xl border border-outline-variant bg-surface-card p-6 shadow-xl">
            {children}
          </section>
        </main>
      </div>
    </div>
  );
}
