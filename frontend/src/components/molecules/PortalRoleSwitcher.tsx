import { Link } from "react-router-dom";
import { type AuthPortalRole, PORTAL_CONFIG } from "../../config/portal-config";

interface PortalRoleSwitcherProps {
  activeRole: AuthPortalRole;
  mode: "login" | "signup";
}

const PORTALS: AuthPortalRole[] = ["CUSTOMER", "SHOPKEEPER", "DELIVERY_PARTNER"];

export function PortalRoleSwitcher({ activeRole, mode }: PortalRoleSwitcherProps) {
  return (
    <div
      className="grid grid-cols-3 gap-1.5 rounded-md border border-outline-variant bg-surface-subtle p-1 mb-6"
      role="tablist"
      aria-label="Select account portal"
    >
      {PORTALS.map((portalRole) => {
        const meta = PORTAL_CONFIG[portalRole];
        const isActive = portalRole === activeRole;
        const targetPath = mode === "login" ? meta.loginPath : meta.signupPath;

        return (
          <Link
            key={portalRole}
            to={targetPath}
            role="tab"
            aria-selected={isActive}
            className={`text-center rounded-sm py-2 px-2 font-label text-label-sm transition-colors ${
              isActive
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-muted hover:text-on-surface hover:bg-surface-card"
            }`}
          >
            {meta.label}
          </Link>
        );
      })}
    </div>
  );
}
