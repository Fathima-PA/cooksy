import type { UserRole } from "../types/identity";

export type AuthPortalRole = Exclude<UserRole, "ADMIN">;

export interface PortalMetadata {
  role: AuthPortalRole;
  label: string;
  loginPath: string;
  signupPath: string;
  loginTitle: string;
  loginSubtitle: string;
  signupTitle: string;
  signupSubtitle: string;
  headlineTop: string;
  headlineMiddle?: string;
  headlineHighlight: string;
  heroSubtitle: string;
  solidGreenHero?: boolean;
  highlights: Array<{ icon: string; text: string; iconColorClass: string }>;
}

export const PORTAL_CONFIG: Record<AuthPortalRole, PortalMetadata> = {
  CUSTOMER: {
    role: "CUSTOMER",
    label: "Customer",
    loginPath: "/login",
    signupPath: "/signup",
    loginTitle: "Welcome Back!",
    loginSubtitle: "Sign in to continue your Cooksy journey.",
    signupTitle: "Create Your Account",
    signupSubtitle: "Join Cooksy and make every meal special.",
    headlineTop: "Fresh Ingredients.",
    headlineMiddle: "Better Meals.",
    headlineHighlight: "Happier You.",
    heroSubtitle:
      "Your everyday destination for fresh groceries, AI-powered recipes and a community that loves food.",
    highlights: [
      {
        icon: "storefront",
        text: "Fresh groceries from nearby shops.",
        iconColorClass: "text-on-primary",
      },
      {
        icon: "auto_awesome",
        text: "Discover recipes with AI.",
        iconColorClass: "text-secondary",
      },
      {
        icon: "groups",
        text: "Connect with food lovers.",
        iconColorClass: "text-accent",
      },
    ],
  },
  SHOPKEEPER: {
    role: "SHOPKEEPER",
    label: "Shopkeeper",
    loginPath: "/shopkeeper/login",
    signupPath: "/shopkeeper/signup",
    loginTitle: "Welcome Back!",
    loginSubtitle: "Sign in to manage your Cooksy shop.",
    signupTitle: "Register your grocery shop",
    signupSubtitle: "Complete your shopkeeper profile, store details, and business verification.",
    headlineTop: "Fresh Stock.",
    headlineMiddle: "Faster Orders.",
    headlineHighlight: "Thriving Shop.",
    heroSubtitle:
      "Your dedicated shopkeeper portal to manage grocery inventory, fulfill neighborhood orders, and grow your local store with Cooksy.",
    highlights: [
      {
        icon: "storefront",
        text: "Manage shop catalog & live inventory",
        iconColorClass: "text-on-primary",
      },
      {
        icon: "local_shipping",
        text: "Fulfill local orders & delivery operations",
        iconColorClass: "text-secondary",
      },
      {
        icon: "payments",
        text: "Track daily earnings & payouts",
        iconColorClass: "text-accent",
      },
    ],
  },
  DELIVERY_PARTNER: {
    role: "DELIVERY_PARTNER",
    label: "Delivery",
    loginPath: "/delivery/login",
    signupPath: "/delivery/signup",
    loginTitle: "Welcome Back!",
    loginSubtitle: "Sign in to manage your deliveries.",
    signupTitle: "Register as Delivery Partner",
    signupSubtitle: "Create your partner account and vehicle profile.",
    headlineTop: "Deliver",
    headlineHighlight: "with Cooksy.",
    heroSubtitle:
      "Access your assigned orders, update delivery statuses in real time, and review your completed drop-offs from one desktop workspace.",
    solidGreenHero: true,
    highlights: [
      {
        icon: "assignment",
        text: "Assigned Deliveries — View active customer drop-offs",
        iconColorClass: "text-on-primary",
      },
      {
        icon: "sync_alt",
        text: "Status Updates — Confirm delivery transitions",
        iconColorClass: "text-secondary",
      },
      {
        icon: "history",
        text: "Delivery History — Search completed orders",
        iconColorClass: "text-accent",
      },
    ],
  },
};
