import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { DashboardTemplate } from "../components/templates/DashboardTemplate";
import { PORTAL_CONFIG } from "../config/portal-config";
import type { PublicUser, UserRole } from "../types/identity";

interface RoleActionCard {
  icon: string;
  title: string;
  description: string;
  badge: string;
}

interface ShopDraft {
  shopName?: string;
  shopAddress?: string;
}

interface DeliveryDraft {
  vehicleType?: string;
  vehicleNumber?: string;
}

const DEFAULT_CARDS: RoleActionCard[] = [
  {
    icon: "storefront",
    title: "Explore Nearby Shops",
    description: "Browse local grocery stores, fresh produce, and daily staples.",
    badge: "Marketplace Service",
  },
  {
    icon: "auto_awesome",
    title: "AI Recipe Assistant",
    description: "Generate recipes from ingredients in your kitchen and add items to cart.",
    badge: "AI Recipe Service",
  },
  {
    icon: "groups",
    title: "Food Community",
    description: "Share cooking posts, follow creators, and save community recipes.",
    badge: "Community Service",
  },
];

const ROLE_CARDS: Partial<Record<UserRole, RoleActionCard[]>> = {
  CUSTOMER: DEFAULT_CARDS,
  SHOPKEEPER: [
    {
      icon: "storefront",
      title: "Shop Profile & KYC",
      description: "Submit shop address, hours, delivery fee, and verification documents.",
      badge: "Marketplace Service",
    },
    {
      icon: "restaurant_menu",
      title: "Products & Variants",
      description: "Create grocery categories, SKUs, units, and variant pricing.",
      badge: "Marketplace Service",
    },
    {
      icon: "verified_user",
      title: "Inventory & Stock",
      description: "Track stock levels, reorder alerts, and atomic order reservations.",
      badge: "Inventory Service",
    },
  ],
  DELIVERY_PARTNER: [
    {
      icon: "verified_user",
      title: "Partner Profile & Vehicle",
      description: "Complete vehicle details and delivery partner verification.",
      badge: "Delivery Service",
    },
    {
      icon: "storefront",
      title: "Assigned Deliveries",
      description: "Accept active pickup assignments and view customer drop-off info.",
      badge: "Delivery Service",
    },
    {
      icon: "location_on",
      title: "Live Delivery Tracking",
      description: "Update pickup, transit, and completion events in real time.",
      badge: "Delivery Service",
    },
  ],
};

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function readJsonDraft<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<PublicUser | null>(() => readStoredUser());

  useEffect(() => {
    const token = localStorage.getItem("cooksy_access_token");
    if (!token || !user) {
      navigate("/login", { replace: true });
    }
  }, [navigate, user]);

  const handleSignOut = () => {
    const targetLogin =
      user && user.role !== "ADMIN" ? PORTAL_CONFIG[user.role].loginPath : "/login";
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    setUser(null);
    navigate(targetLogin);
  };

  if (!user) return null;

  const cards = ROLE_CARDS[user.role] ?? DEFAULT_CARDS;
  const shopDraft =
    user.role === "SHOPKEEPER"
      ? readJsonDraft<ShopDraft>(`cooksy_shop_draft_${user.email.toLowerCase()}`)
      : null;
  const deliveryDraft =
    user.role === "DELIVERY_PARTNER"
      ? readJsonDraft<DeliveryDraft>(`cooksy_delivery_draft_${user.email.toLowerCase()}`)
      : null;

  return (
    <DashboardTemplate
      title={`Welcome, ${user.fullName}!`}
      subtitle="You are signed in to Cooksy Identity Service (Week 1 Demo Dashboard)."
      user={user}
      onSignOut={handleSignOut}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-outline-variant bg-surface-subtle p-5 mb-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-headline text-title-md text-on-surface-card">{user.email}</span>
            <Badge tone="primary">{user.role}</Badge>
            <Badge tone={user.isEmailVerified ? "primary" : "accent"}>
              {user.isEmailVerified ? "Email Verified" : "Email Pending"}
            </Badge>
            {shopDraft?.shopName && <Badge tone="subtle">{shopDraft.shopName}</Badge>}
            {deliveryDraft?.vehicleNumber && (
              <Badge tone="subtle">
                {deliveryDraft.vehicleType} • {deliveryDraft.vehicleNumber}
              </Badge>
            )}
          </div>
          <span className="font-body text-body-sm text-on-surface-muted">User ID: {user.id}</span>
        </div>

        <Button variant="secondary" fullWidth={false} onClick={handleSignOut}>
          Sign Out
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {cards.map((card) => (
          <div
            key={card.title}
            className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface-card p-5 shadow-sm"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-container text-primary">
                  <MaterialIcon name={card.icon} />
                </div>
                <Badge tone="subtle">{card.badge}</Badge>
              </div>
              <h2 className="font-headline text-title-md text-on-surface-card">{card.title}</h2>
              <p className="font-body text-body-md text-on-surface-muted">{card.description}</p>
            </div>
            <span className="font-label text-label-sm text-primary">
              Ready for next microservices phase
            </span>
          </div>
        ))}
      </div>
    </DashboardTemplate>
  );
}
