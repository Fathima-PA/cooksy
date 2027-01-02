import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { marketplaceApi } from "../api/marketplace-api";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { Footer } from "../components/organisms/Footer";
import { Navbar } from "../components/organisms/Navbar";
import { useToast } from "../context/ToastContext";
import type { PublicUser } from "../types/identity";
import type { WishlistDto } from "../types/marketplace";

type AccountTab =
  | "profile"
  | "orders"
  | "addresses"
  | "wishlist"
  | "wallet"
  | "notifications"
  | "preferences"
  | "security"
  | "support";

interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

interface ProfileExtra {
  dob: string;
  avatarUrl: string;
}

interface NotificationPrefs {
  orderEmail: boolean;
  orderPush: boolean;
  deliveryEmail: boolean;
  deliveryPush: boolean;
  promoEmail: boolean;
  promoPush: boolean;
  recipeEmail: boolean;
  recipePush: boolean;
  communityEmail: boolean;
  communityPush: boolean;
}

interface ShoppingPrefs {
  categories: string[];
  dietary: string;
  language: string;
  location: string;
}

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  orderEmail: true,
  orderPush: true,
  deliveryEmail: false,
  deliveryPush: true,
  promoEmail: true,
  promoPush: false,
  recipeEmail: true,
  recipePush: true,
  communityEmail: false,
  communityPush: true,
};

const DEFAULT_SHOPPING_PREFS: ShoppingPrefs = {
  categories: [],
  dietary: "",
  language: "",
  location: "",
};

const NAV_TABS: Array<{ id: AccountTab; label: string; icon: string }> = [
  { id: "profile", label: "My Profile", icon: "person" },
  { id: "orders", label: "My Orders", icon: "receipt_long" },
  { id: "addresses", label: "Saved Addresses", icon: "location_on" },
  { id: "wishlist", label: "My Wishlist", icon: "favorite" },
  { id: "wallet", label: "Cooksy Wallet", icon: "account_balance_wallet" },
  { id: "notifications", label: "Notifications", icon: "notifications" },
  { id: "preferences", label: "Preferences", icon: "tune" },
  { id: "security", label: "Security & Password", icon: "shield_lock" },
  { id: "support", label: "Help & Support", icon: "help" },
];

const FOOD_CATEGORY_PREFS = ["Fresh Vegetables", "Fruits", "Dairy & Eggs", "Bakery"] as const;

const DIETARY_OPTIONS = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "none", label: "No Preference" },
] as const;

function readStoredUser(): PublicUser | null {
  const raw = localStorage.getItem("cooksy_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PublicUser;
  } catch {
    return null;
  }
}

function readJsonStorage<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getInitials(name?: string): string {
  if (!name) return "CK";
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatMemberDate(isoDate?: string): string {
  if (!isoDate) return "Member on Cooksy";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Member on Cooksy";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function isValidTab(value: string | null): value is AccountTab {
  return NAV_TABS.some((t) => t.id === value);
}

export function AccountSettingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<AccountTab>(
    isValidTab(initialTab) ? initialTab : "profile",
  );

  const [user, setUser] = useState<PublicUser | null>(() => readStoredUser());
  const userId = user?.id ?? "guest";

  const [profileExtra, setProfileExtra] = useState<ProfileExtra>(() =>
    readJsonStorage<ProfileExtra>(`cooksy_profile_extra_${userId}`, {
      dob: "",
      avatarUrl: "",
    }),
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [fullNameInput, setFullNameInput] = useState(user?.fullName ?? "");
  const [emailInput, setEmailInput] = useState(user?.email ?? "");
  const [phoneInput, setPhoneInput] = useState(user?.phone ?? "");
  const [dobInput, setDobInput] = useState(profileExtra.dob);

  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    readJsonStorage<SavedAddress[]>(`cooksy_customer_addresses_${userId}`, []),
  );
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState("");
  const [addrRecipient, setAddrRecipient] = useState(user?.fullName ?? "");
  const [addrPhone, setAddrPhone] = useState(user?.phone ?? "");
  const [addrLine1, setAddrLine1] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [addrPincode, setAddrPincode] = useState("");
  const [pendingDeleteAddrId, setPendingDeleteAddrId] = useState<string | null>(null);

  const [wishlist, setWishlist] = useState<WishlistDto | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [loadingCommerce, setLoadingCommerce] = useState(true);
  const [busyVariantId, setBusyVariantId] = useState<string | null>(null);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() =>
    readJsonStorage<NotificationPrefs>(`cooksy_notif_prefs_${userId}`, DEFAULT_NOTIF_PREFS),
  );
  const [shoppingPrefs, setShoppingPrefs] = useState<ShoppingPrefs>(() =>
    readJsonStorage<ShoppingPrefs>(`cooksy_shopping_prefs_${userId}`, DEFAULT_SHOPPING_PREFS),
  );

  // Security & OTP Reset Password
  const [otpRequested, setOtpRequested] = useState(false);
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const token = localStorage.getItem("cooksy_access_token") ?? "";

  const loadAccountData = useCallback(async () => {
    const activeToken = localStorage.getItem("cooksy_access_token");
    if (!activeToken) {
      navigate("/login", { replace: true });
      return;
    }

    setLoadingCommerce(true);
    try {
      const [wishlistData, cartData] = await Promise.all([
        marketplaceApi.getWishlist(activeToken),
        marketplaceApi.getCart(activeToken),
      ]);
      setWishlist(wishlistData);
      setCartCount(cartData.itemCount);
    } catch {
      // Non-blocking if commerce endpoints temporarily fail
    } finally {
      setLoadingCommerce(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadAccountData();
  }, [loadAccountData]);

  const selectTab = (tab: AccountTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast("Please upload an image under 2 MB.", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      const nextExtra: ProfileExtra = { ...profileExtra, avatarUrl: result };
      setProfileExtra(nextExtra);
      localStorage.setItem(`cooksy_profile_extra_${userId}`, JSON.stringify(nextExtra));
      showToast("Profile photo updated locally.", "success");
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSave = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = fullNameInput.trim();
    const trimmedEmail = emailInput.trim();
    const trimmedPhone = phoneInput.trim();

    if (trimmedName.length < 2 || !trimmedEmail.includes("@")) {
      showToast("Please enter a valid full name and email address.", "error");
      return;
    }

    if (user) {
      const updatedUser: PublicUser = {
        ...user,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone || null,
      };
      setUser(updatedUser);
      localStorage.setItem("cooksy_user", JSON.stringify(updatedUser));
    }

    const nextExtra: ProfileExtra = { ...profileExtra, dob: dobInput };
    setProfileExtra(nextExtra);
    localStorage.setItem(`cooksy_profile_extra_${userId}`, JSON.stringify(nextExtra));
    setIsEditingProfile(false);
    showToast("Personal information saved in this browser.", "success");
  };

  const resetAddressForm = () => {
    setShowAddressForm(false);
    setEditingAddressId(null);
    setAddrLabel("");
    setAddrRecipient(user?.fullName ?? "");
    setAddrPhone(user?.phone ?? "");
    setAddrLine1("");
    setAddrCity("");
    setAddrPincode("");
  };

  const openEditAddress = (addr: SavedAddress) => {
    setEditingAddressId(addr.id);
    setAddrLabel(addr.label);
    setAddrRecipient(addr.recipientName);
    setAddrPhone(addr.phone);
    setAddrLine1(addr.line1);
    setAddrCity(addr.city);
    setAddrPincode(addr.pincode);
    setShowAddressForm(true);
  };

  const persistAddresses = (nextList: SavedAddress[]) => {
    setAddresses(nextList);
    localStorage.setItem(`cooksy_customer_addresses_${userId}`, JSON.stringify(nextList));
  };

  const handleSaveAddress = (event: FormEvent) => {
    event.preventDefault();
    if (!addrLabel.trim() || !addrLine1.trim() || !addrCity.trim() || !addrPincode.trim()) {
      showToast("Please fill in label, street address, city, and PIN code.", "error");
      return;
    }

    if (editingAddressId) {
      const updated = addresses.map((item) =>
        item.id === editingAddressId
          ? {
              ...item,
              label: addrLabel.trim(),
              recipientName: addrRecipient.trim() || user?.fullName || "Customer",
              phone: addrPhone.trim(),
              line1: addrLine1.trim(),
              city: addrCity.trim(),
              pincode: addrPincode.trim(),
            }
          : item,
      );
      persistAddresses(updated);
      showToast("Address updated.", "success");
    } else {
      const created: SavedAddress = {
        id: crypto.randomUUID(),
        label: addrLabel.trim(),
        recipientName: addrRecipient.trim() || user?.fullName || "Customer",
        phone: addrPhone.trim(),
        line1: addrLine1.trim(),
        city: addrCity.trim(),
        pincode: addrPincode.trim(),
        isDefault: addresses.length === 0,
      };
      persistAddresses([...addresses, created]);
      showToast("New delivery address saved.", "success");
    }

    resetAddressForm();
  };

  const handleSetDefaultAddress = (addressId: string) => {
    const updated = addresses.map((item) => ({
      ...item,
      isDefault: item.id === addressId,
    }));
    persistAddresses(updated);
    showToast("Default delivery address updated.", "success");
  };

  const handleConfirmDeleteAddress = () => {
    if (!pendingDeleteAddrId) return;
    const remaining = addresses.filter((item) => item.id !== pendingDeleteAddrId);
    if (remaining.length > 0 && !remaining.some((item) => item.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    persistAddresses(remaining);
    setPendingDeleteAddrId(null);
    showToast("Address removed.", "info");
  };

  const handleWishlistAddToCart = async (variantId: string, productName: string) => {
    if (!token) return;
    setBusyVariantId(variantId);
    try {
      const updatedCart = await marketplaceApi.addToCart(token, variantId, 1);
      setCartCount(updatedCart.itemCount);
      showToast(`${productName} added to your cart.`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add item to cart", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleWishlistRemove = async (variantId: string, productName: string) => {
    if (!token) return;
    setBusyVariantId(variantId);
    try {
      const updated = await marketplaceApi.removeFromWishlist(token, variantId);
      setWishlist(updated);
      showToast(`${productName} removed from wishlist.`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to remove item", "error");
    } finally {
      setBusyVariantId(null);
    }
  };

  const handleSaveNotifs = () => {
    localStorage.setItem(`cooksy_notif_prefs_${userId}`, JSON.stringify(notifPrefs));
    showToast("Notification preferences saved.", "success");
  };

  const toggleCategoryPref = (cat: string) => {
    setShoppingPrefs((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((item) => item !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleSaveShoppingPrefs = () => {
    localStorage.setItem(`cooksy_shopping_prefs_${userId}`, JSON.stringify(shoppingPrefs));
    showToast("Shopping and dietary preferences saved.", "success");
  };

  const handleSendPasswordResetOtp = async () => {
    if (!user?.email) return;
    setSecurityBusy(true);
    try {
      const message = await identityApi.forgotPassword({ email: user.email });
      setOtpRequested(true);
      showToast(message || `Verification OTP sent to ${user.email}.`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Unable to send verification code", "error");
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user?.email) return;
    if (!resetOtp.trim() || newPassword.length < 8 || newPassword !== confirmPassword) {
      showToast("Enter the OTP and matching passwords (min 8 characters).", "error");
      return;
    }

    setSecurityBusy(true);
    try {
      const message = await identityApi.resetPassword({
        email: user.email,
        otp: resetOtp.trim(),
        newPassword,
        confirmPassword,
      });
      setOtpRequested(false);
      setResetOtp("");
      setNewPassword("");
      setConfirmPassword("");
      showToast(message || "Password updated securely.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Password reset failed", "error");
    } finally {
      setSecurityBusy(false);
    }
  };

  const performSignOut = () => {
    localStorage.removeItem("cooksy_access_token");
    localStorage.removeItem("cooksy_user");
    navigate("/login");
  };

  const wishlistItems = wishlist?.items ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
      <Navbar user={user} cartCount={cartCount} onSignOut={() => setShowLogoutModal(true)} />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 flex-1">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-on-surface-muted"
        >
          <Link to="/dashboard" className="hover:text-primary transition-colors">
            Home
          </Link>
          <MaterialIcon name="chevron_right" className="h-4 w-4" />
          <span className="font-label text-label-sm text-on-surface" aria-current="page">
            My Account
          </span>
        </nav>

        {/* Profile Overview Card */}
        <section
          aria-label="Profile overview"
          className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <div className="relative shrink-0 self-start sm:self-auto">
              {profileExtra.avatarUrl ? (
                <img
                  src={profileExtra.avatarUrl}
                  alt={user?.fullName ?? "Customer avatar"}
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-cover border-2 border-primary-container"
                />
              ) : (
                <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-headline-md border-2 border-primary/20">
                  {getInitials(user?.fullName)}
                </div>
              )}

              {user?.isEmailVerified && (
                <span
                  className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-on-primary border-2 border-surface-card"
                  title="Verified Account"
                >
                  <MaterialIcon name="verified" className="h-3.5 w-3.5" />
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-headline text-headline-lg text-on-surface">
                  {user?.fullName ?? "Cooksy Customer"}
                </h1>
                <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container capitalize">
                  {user?.role?.toLowerCase().replace("_", " ") ?? "Customer"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-md text-on-surface-muted">
                {user?.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <MaterialIcon name="mail" className="text-primary h-4 w-4" />
                    <span>{user.email}</span>
                  </span>
                )}
                {user?.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <MaterialIcon name="call" className="text-primary h-4 w-4" />
                    <span className="tabular-nums">{user.phone}</span>
                  </span>
                )}
              </div>

              <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                Member since {formatMemberDate(user?.createdAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              selectTab("profile");
              setIsEditingProfile(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors shrink-0"
          >
            <MaterialIcon name="edit" />
            <span>Edit Profile</span>
          </button>
        </section>

        {/* Sidebar Navigation + Main Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside
            aria-label="Account navigation"
            className="lg:col-span-3 rounded-xl border border-outline-variant bg-surface-card p-2 sm:p-3 shadow-sm"
          >
            <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
              {NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => selectTab(tab.id)}
                    className={`shrink-0 flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-md transition-colors text-left whitespace-nowrap ${
                      isActive
                        ? "bg-primary text-on-primary"
                        : "text-on-surface hover:bg-surface-subtle"
                    }`}
                  >
                    <MaterialIcon
                      name={tab.icon}
                      className={isActive ? "text-on-primary" : "text-on-surface-muted"}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <div className="hidden lg:block my-1 border-t border-outline-variant" />

              <button
                type="button"
                onClick={() => setShowLogoutModal(true)}
                className="shrink-0 flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-label text-label-md text-error hover:bg-error-container/40 transition-colors text-left whitespace-nowrap"
              >
                <MaterialIcon name="logout" />
                <span>Logout</span>
              </button>
            </nav>
          </aside>

          <div className="lg:col-span-9 flex flex-col gap-6">
            {/* 1. PERSONAL INFORMATION */}
            {activeTab === "profile" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant pb-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Personal Information
                    </h2>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Keep your contact details and profile photo up to date.
                    </p>
                  </div>
                  {!isEditingProfile && (
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-subtle px-4 py-2 font-label text-label-md text-on-surface hover:border-primary transition-colors self-start sm:self-auto"
                    >
                      <MaterialIcon name="edit" className="h-4 w-4" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                </div>

                <form onSubmit={handleProfileSave} className="flex flex-col gap-6" noValidate>
                  {/* Profile Photo */}
                  <div className="rounded-lg border border-dashed border-outline bg-surface-subtle p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {profileExtra.avatarUrl ? (
                        <img
                          src={profileExtra.avatarUrl}
                          alt="Current profile avatar"
                          className="h-14 w-14 rounded-full object-cover border border-outline-variant"
                        />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container font-headline text-title-md">
                          {getInitials(user?.fullName)}
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5">
                        <span className="font-label text-label-lg text-on-surface">
                          Profile Photo
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          JPG or PNG, max 2 MB. Saved locally in your browser.
                        </span>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 rounded-md border border-outline-variant bg-surface-card px-4 py-2 font-label text-label-md text-on-surface hover:border-primary cursor-pointer transition-colors">
                      <MaterialIcon name="photo_camera" className="text-primary h-4 w-4" />
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {/* Form Fields */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="profile-fullname"
                        className="font-label text-label-md text-on-surface"
                      >
                        Full Name
                      </label>
                      <input
                        id="profile-fullname"
                        type="text"
                        value={fullNameInput}
                        disabled={!isEditingProfile}
                        onChange={(e) => setFullNameInput(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-80"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="profile-email"
                        className="font-label text-label-md text-on-surface"
                      >
                        Email Address
                      </label>
                      <input
                        id="profile-email"
                        type="email"
                        value={emailInput}
                        disabled={!isEditingProfile}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-80"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="profile-phone"
                        className="font-label text-label-md text-on-surface"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="profile-phone"
                        type="tel"
                        value={phoneInput}
                        placeholder="Add mobile number"
                        disabled={!isEditingProfile}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface tabular-nums focus:bg-surface-card focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-80"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="profile-dob"
                        className="font-label text-label-md text-on-surface"
                      >
                        Date of Birth{" "}
                        <span className="text-on-surface-muted font-body">(Optional)</span>
                      </label>
                      <input
                        id="profile-dob"
                        type="date"
                        value={dobInput}
                        disabled={!isEditingProfile}
                        onChange={(e) => setDobInput(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface tabular-nums focus:bg-surface-card focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-80"
                      />
                    </div>
                  </div>

                  {isEditingProfile && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-outline-variant">
                      <button
                        type="button"
                        onClick={() => {
                          setFullNameInput(user?.fullName ?? "");
                          setEmailInput(user?.email ?? "");
                          setPhoneInput(user?.phone ?? "");
                          setDobInput(profileExtra.dob);
                          setIsEditingProfile(false);
                        }}
                        className="inline-flex items-center justify-center rounded-md border border-outline-variant bg-surface-card px-5 py-2.5 font-label text-label-lg text-on-surface hover:bg-surface-subtle transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
                      >
                        <MaterialIcon name="save" className="h-4 w-4" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  )}
                </form>
              </section>
            )}

            {/* 2. MY ORDERS (WEEK 3) */}
            {activeTab === "orders" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant pb-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <h2 className="font-headline text-headline-md text-on-surface">My Orders</h2>
                      <span className="rounded-full bg-surface-subtle border border-outline-variant px-2.5 py-0.5 font-label text-label-sm text-on-surface-muted">
                        Week 3
                      </span>
                    </div>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Order placement, checkout, and live delivery tracking launch in Week 3.
                    </p>
                  </div>
                  <Link
                    to="/cart"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors self-start sm:self-auto"
                  >
                    <span>View My Cart ({cartCount})</span>
                    <MaterialIcon name="arrow_forward" className="h-4 w-4" />
                  </Link>
                </div>

                <div className="rounded-xl border border-dashed border-outline-variant bg-surface-subtle p-8 text-center flex flex-col items-center gap-3">
                  <MaterialIcon name="receipt_long" className="h-10 w-10 text-primary" />
                  <h3 className="font-headline text-title-md text-on-surface">
                    No Orders Placed Yet
                  </h3>
                  <p className="font-body text-body-md text-on-surface-muted max-w-md">
                    Once Week 3 Checkout &amp; Order Management is connected, your active and past
                    grocery orders will appear here.
                  </p>
                  <Link
                    to="/shops"
                    className="mt-1 rounded-md border border-primary bg-surface-card px-5 py-2 font-label text-label-md text-primary hover:bg-primary-container/30 transition-colors"
                  >
                    Browse Grocery Shops
                  </Link>
                </div>
              </section>
            )}

            {/* 3. SAVED ADDRESSES */}
            {activeTab === "addresses" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant pb-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-headline-md text-on-surface">
                      Saved Addresses
                    </h2>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Manage delivery locations saved in your browser for faster checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (showAddressForm) {
                        resetAddressForm();
                      } else {
                        setShowAddressForm(true);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2.5 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors self-start sm:self-auto"
                  >
                    <MaterialIcon name="add_location_alt" className="h-4 w-4" />
                    <span>{showAddressForm ? "Close Form" : "Add New Address"}</span>
                  </button>
                </div>

                {showAddressForm && (
                  <form
                    onSubmit={handleSaveAddress}
                    className="rounded-lg border border-outline-variant bg-surface-subtle p-4 sm:p-5 flex flex-col gap-4"
                  >
                    <h3 className="font-headline text-title-md text-on-surface">
                      {editingAddressId ? "Edit Delivery Address" : "New Delivery Address"}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="Label (e.g., Home, Work)"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Recipient Name"
                        value={addrRecipient}
                        onChange={(e) => setAddrRecipient(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <input
                        type="tel"
                        placeholder="Phone number"
                        value={addrPhone}
                        onChange={(e) => setAddrPhone(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="PIN code"
                        value={addrPincode}
                        onChange={(e) => setAddrPincode(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Flat, house no., street, landmark"
                        value={addrLine1}
                        onChange={(e) => setAddrLine1(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="City & District"
                        value={addrCity}
                        onChange={(e) => setAddrCity(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-card px-3.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={resetAddressForm}
                        className="rounded-md border border-outline-variant bg-surface-card px-4 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-md bg-primary px-4 py-2 font-label text-label-md text-on-primary hover:bg-primary-hover"
                      >
                        {editingAddressId ? "Update Address" : "Save Address"}
                      </button>
                    </div>
                  </form>
                )}

                {addresses.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-outline-variant bg-surface-subtle p-8 text-center flex flex-col items-center gap-2">
                    <MaterialIcon name="location_on" className="h-9 w-9 text-on-surface-muted" />
                    <p className="font-headline text-title-md text-on-surface">
                      No saved addresses yet
                    </p>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Click &ldquo;Add New Address&rdquo; above to save your Home or Work address.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((addr) => {
                      const isWork = addr.label.toLowerCase() === "work";
                      return (
                        <article
                          key={addr.id}
                          className={`rounded-xl border bg-surface-card p-5 flex flex-col justify-between gap-4 ${
                            addr.isDefault ? "border-primary" : "border-outline-variant"
                          }`}
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <MaterialIcon
                                  name={isWork ? "work" : "home"}
                                  className="text-primary"
                                />
                                <h3 className="font-headline text-title-md text-on-surface">
                                  {addr.label}
                                </h3>
                              </div>
                              {addr.isDefault && (
                                <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-label text-label-sm text-on-primary-container">
                                  Default
                                </span>
                              )}
                            </div>
                            <p className="font-label text-label-md text-on-surface">
                              {addr.recipientName}
                            </p>
                            <p className="font-body text-body-md text-on-surface-muted">
                              {addr.line1}, {addr.city} - {addr.pincode}
                            </p>
                            {addr.phone && (
                              <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                                Phone: {addr.phone}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-outline-variant">
                            {!addr.isDefault && (
                              <button
                                type="button"
                                onClick={() => handleSetDefaultAddress(addr.id)}
                                className="rounded-md border border-primary bg-primary-container/30 px-3 py-1.5 font-label text-label-sm text-primary hover:bg-primary-container/60"
                              >
                                Set as Default
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditAddress(addr)}
                              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-1.5 font-label text-label-sm text-on-surface hover:border-primary"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteAddrId(addr.id)}
                              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-1.5 font-label text-label-sm text-error hover:bg-error-container/40"
                            >
                              Delete
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 4. MY WISHLIST (LIVE API) */}
            {activeTab === "wishlist" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline-variant pb-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-headline-md text-on-surface">
                      My Wishlist ({wishlistItems.length})
                    </h2>
                    <p className="font-body text-body-md text-on-surface-muted">
                      Saved groceries from your favourite local shops.
                    </p>
                  </div>
                  <Link
                    to="/wishlist"
                    className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline shrink-0"
                  >
                    <span>Open Full Wishlist Page</span>
                    <MaterialIcon name="arrow_forward" className="h-4 w-4" />
                  </Link>
                </div>

                {loadingCommerce ? (
                  <p className="font-body text-body-md text-on-surface-muted">
                    Loading your saved wishlist...
                  </p>
                ) : wishlistItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-outline-variant bg-surface-subtle p-8 text-center flex flex-col items-center gap-3">
                    <MaterialIcon name="favorite" className="h-10 w-10 text-accent" />
                    <h3 className="font-headline text-title-md text-on-surface">
                      Your wishlist is empty
                    </h3>
                    <Link
                      to="/shops"
                      className="rounded-md bg-primary px-5 py-2 font-label text-label-md text-on-primary hover:bg-primary-hover"
                    >
                      Explore Shops
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {wishlistItems.map((item) => {
                      const inStock = item.isAvailable && item.availableStock > 0;
                      const isBusy = busyVariantId === item.productVariantId;

                      return (
                        <article
                          key={item.id}
                          className="rounded-xl border border-outline-variant bg-surface-card p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex flex-col gap-3">
                            {item.productImageUrl ? (
                              <img
                                src={item.productImageUrl}
                                alt={item.productName}
                                className="h-36 w-full rounded-lg object-cover bg-surface-subtle"
                              />
                            ) : (
                              <div className="h-36 w-full rounded-lg bg-surface-subtle flex items-center justify-center text-on-surface-muted">
                                <MaterialIcon name="grocery" className="h-9 w-9" />
                              </div>
                            )}

                            <div className="flex flex-col gap-1">
                              <span className="font-label text-label-sm text-primary truncate">
                                {item.shopName}
                              </span>
                              <Link
                                to={`/products/${item.productId}`}
                                className="font-headline text-title-md text-on-surface hover:text-primary line-clamp-1"
                              >
                                {item.productName}
                              </Link>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-headline text-title-md text-on-surface tabular-nums">
                                  ₹{item.unitPrice}{" "}
                                  <span className="font-body text-body-sm text-on-surface-muted">
                                    / {item.unit}
                                  </span>
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                                    inStock
                                      ? "bg-secondary-container text-on-secondary-container"
                                      : "bg-error-container text-on-error-container"
                                  }`}
                                >
                                  {inStock ? "In Stock" : "Out of Stock"}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-outline-variant">
                            <button
                              type="button"
                              disabled={!inStock || isBusy}
                              onClick={() =>
                                void handleWishlistAddToCart(
                                  item.productVariantId,
                                  item.productName,
                                )
                              }
                              className="flex-1 rounded-md bg-primary px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary-hover transition-colors disabled:bg-surface-subtle disabled:text-on-surface-muted disabled:cursor-not-allowed"
                            >
                              {inStock ? (isBusy ? "Adding..." : "Add to Cart") : "Unavailable"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-label={`Remove ${item.productName} from wishlist`}
                              onClick={() =>
                                void handleWishlistRemove(item.productVariantId, item.productName)
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-outline-variant text-error hover:bg-error-container/40"
                            >
                              <MaterialIcon name="delete" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* 5. COOKSY WALLET (WEEK 3) */}
            {activeTab === "wallet" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="rounded-xl bg-primary p-6 text-on-primary flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-primary-container">
                      Cooksy Wallet • Payment Service (Week 3)
                    </span>
                    <span className="font-headline text-headline-lg">
                      Wallet &amp; UPI Top-Ups Coming Soon
                    </span>
                  </div>
                  <span className="rounded-full bg-surface-card/15 px-4 py-2 font-label text-label-md text-on-primary self-start sm:self-auto">
                    Unlocks in Week 3
                  </span>
                </div>

                <div className="rounded-xl border border-dashed border-outline-variant bg-surface-subtle p-6 text-center">
                  <p className="font-body text-body-md text-on-surface-muted max-w-lg mx-auto">
                    Online payments, order refunds, and Cooksy Wallet transactions will be managed
                    through the Payment Service once checkout launches in Week 3.
                  </p>
                </div>
              </section>
            )}

            {/* 6. NOTIFICATIONS */}
            {activeTab === "notifications" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Notification Settings
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Choose how Cooksy keeps you updated across email and push alerts.
                  </p>
                </div>

                <div className="flex flex-col divide-y divide-outline-variant">
                  {(
                    [
                      {
                        title: "Order Updates",
                        desc: "Order confirmation, packing status, and invoice receipts.",
                        emailKey: "orderEmail",
                        pushKey: "orderPush",
                      },
                      {
                        title: "Delivery Notifications",
                        desc: "Live rider dispatch and doorstep arrival alerts.",
                        emailKey: "deliveryEmail",
                        pushKey: "deliveryPush",
                      },
                      {
                        title: "Promotional Offers",
                        desc: "Seasonal discounts and local shop deals.",
                        emailKey: "promoEmail",
                        pushKey: "promoPush",
                      },
                      {
                        title: "Recipe Recommendations",
                        desc: "AI-curated meal ideas from ingredients you buy.",
                        emailKey: "recipeEmail",
                        pushKey: "recipePush",
                      },
                      {
                        title: "Community Activity",
                        desc: "Likes, comments, and replies on your food posts.",
                        emailKey: "communityEmail",
                        pushKey: "communityPush",
                      },
                    ] as const
                  ).map((row) => (
                    <div
                      key={row.title}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <h3 className="font-label text-label-lg text-on-surface">{row.title}</h3>
                        <p className="font-body text-body-sm text-on-surface-muted">{row.desc}</p>
                      </div>
                      <div className="flex items-center gap-5">
                        <label className="inline-flex items-center gap-2 font-label text-label-md text-on-surface cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notifPrefs[row.emailKey]}
                            onChange={(e) =>
                              setNotifPrefs((prev) => ({
                                ...prev,
                                [row.emailKey]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded border-outline text-primary focus:ring-primary"
                          />
                          <span>Email</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-label text-label-md text-on-surface cursor-pointer">
                          <input
                            type="checkbox"
                            checked={notifPrefs[row.pushKey]}
                            onChange={(e) =>
                              setNotifPrefs((prev) => ({
                                ...prev,
                                [row.pushKey]: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded border-outline text-primary focus:ring-primary"
                          />
                          <span>Push</span>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveNotifs}
                    className="rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
                  >
                    Save Preferences
                  </button>
                </div>
              </section>
            )}

            {/* 7. PREFERENCES */}
            {activeTab === "preferences" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
                  <h2 className="font-headline text-headline-md text-on-surface">Preferences</h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Tailor your shopping categories, dietary filters, language, and default area.
                  </p>
                </div>

                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-2.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Preferred Food Categories
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {FOOD_CATEGORY_PREFS.map((cat) => (
                        <label
                          key={cat}
                          className="inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-subtle px-3.5 py-2 font-label text-label-md text-on-surface cursor-pointer hover:border-primary"
                        >
                          <input
                            type="checkbox"
                            checked={shoppingPrefs.categories.includes(cat)}
                            onChange={() => toggleCategoryPref(cat)}
                            className="h-4 w-4 rounded border-outline text-primary focus:ring-primary"
                          />
                          <span>{cat}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Dietary Preferences
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {DIETARY_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className="flex items-center gap-2 rounded-lg border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-label text-label-md text-on-surface cursor-pointer hover:border-primary"
                        >
                          <input
                            type="radio"
                            name="dietary"
                            value={opt.value}
                            checked={shoppingPrefs.dietary === opt.value}
                            onChange={(e) =>
                              setShoppingPrefs((prev) => ({
                                ...prev,
                                dietary: e.target.value,
                              }))
                            }
                            className="h-4 w-4 border-outline text-primary focus:ring-primary"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="pref-lang"
                        className="font-label text-label-md text-on-surface"
                      >
                        Preferred Language
                      </label>
                      <select
                        id="pref-lang"
                        value={shoppingPrefs.language}
                        onChange={(e) =>
                          setShoppingPrefs((prev) => ({ ...prev, language: e.target.value }))
                        }
                        className="rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <option value="">Select language</option>
                        <option value="en">English</option>
                        <option value="ml">Malayalam</option>
                        <option value="hi">Hindi</option>
                        <option value="ta">Tamil</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="pref-loc"
                        className="font-label text-label-md text-on-surface"
                      >
                        Location Preference
                      </label>
                      <select
                        id="pref-loc"
                        value={shoppingPrefs.location}
                        onChange={(e) =>
                          setShoppingPrefs((prev) => ({ ...prev, location: e.target.value }))
                        }
                        className="rounded-md border border-outline-variant bg-surface-subtle px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <option value="">Select preferred area</option>
                        <option value="Edappally, Kochi">Edappally, Kochi</option>
                        <option value="Kakkanad, Kochi">Kakkanad, Kochi</option>
                        <option value="Panampilly Nagar, Kochi">Panampilly Nagar, Kochi</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveShoppingPrefs}
                    className="rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors"
                  >
                    Update Preferences
                  </button>
                </div>
              </section>
            )}

            {/* 8. SECURITY & PASSWORD (REAL IDENTITY OTP FLOW) */}
            {activeTab === "security" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Security &amp; Password
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Verify your email and reset your password securely using OTP verification.
                  </p>
                </div>

                <div className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-label text-label-md text-on-surface block">
                      Email Verification Status
                    </span>
                    <span className="font-body text-body-sm text-on-surface-muted">
                      {user?.email}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 font-label text-label-sm w-fit ${
                      user?.isEmailVerified
                        ? "bg-secondary-container text-on-secondary-container"
                        : "bg-accent-container text-on-accent-container"
                    }`}
                  >
                    {user?.isEmailVerified ? "Email Verified" : "Pending Verification"}
                  </span>
                </div>

                {!otpRequested ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={securityBusy || !user?.email}
                      onClick={() => void handleSendPasswordResetOtp()}
                      className="rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-60"
                    >
                      {securityBusy ? "Sending OTP..." : "Send Password Reset OTP"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLogoutModal(true)}
                      className="rounded-md border border-error/40 bg-error-container/30 px-4 py-2.5 font-label text-label-md text-error hover:bg-error-container/60 transition-colors"
                    >
                      Log Out of Account
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleResetPasswordSubmit}
                    className="flex flex-col gap-4 max-w-xl"
                    noValidate
                  >
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="sec-otp" className="font-label text-label-md text-on-surface">
                        6-Digit Verification Code
                      </label>
                      <input
                        id="sec-otp"
                        type="text"
                        placeholder="Enter OTP sent to your email"
                        value={resetOtp}
                        onChange={(e) => setResetOtp(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2.5 px-3.5 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="sec-new" className="font-label text-label-md text-on-surface">
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          id="sec-new"
                          type={showNewPw ? "text" : "password"}
                          placeholder="Create a strong new password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2.5 pl-3.5 pr-10 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Toggle new password visibility"
                          onClick={() => setShowNewPw((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-primary"
                        >
                          <MaterialIcon name={showNewPw ? "visibility_off" : "visibility"} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="sec-confirm"
                        className="font-label text-label-md text-on-surface"
                      >
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <input
                          id="sec-confirm"
                          type={showConfirmPw ? "text" : "password"}
                          placeholder="Re-enter your new password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full rounded-md border border-outline-variant bg-surface-subtle py-2.5 pl-3.5 pr-10 font-body text-body-md text-on-surface focus:bg-surface-card focus:border-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Toggle confirm password visibility"
                          onClick={() => setShowConfirmPw((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-muted hover:text-primary"
                        >
                          <MaterialIcon name={showConfirmPw ? "visibility_off" : "visibility"} />
                        </button>
                      </div>
                    </div>

                    <ul className="rounded-lg border border-outline-variant bg-surface-subtle p-4 flex flex-col gap-1.5 font-body text-body-sm text-on-surface-muted">
                      <li className="flex items-center gap-2">
                        <MaterialIcon name="check_circle" className="text-primary h-4 w-4" />
                        <span>At least 8 characters long</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <MaterialIcon name="check_circle" className="text-primary h-4 w-4" />
                        <span>One uppercase, one lowercase letter, number &amp; special char</span>
                      </li>
                    </ul>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={securityBusy}
                        className="rounded-md bg-primary px-6 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-60"
                      >
                        {securityBusy ? "Updating..." : "Update Password"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpRequested(false)}
                        className="rounded-md border border-outline-variant bg-surface-card px-4 py-2.5 font-label text-label-md text-on-surface hover:bg-surface-subtle"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* 9. HELP & SUPPORT */}
            {activeTab === "support" && (
              <section className="rounded-xl border border-outline-variant bg-surface-card p-5 sm:p-7 shadow-sm flex flex-col gap-6">
                <div className="flex flex-col gap-1 border-b border-outline-variant pb-4">
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Help &amp; Support
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Get answers quickly or reach out to our customer care team.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      showToast("FAQs & Delivery Guide are available in the Footer links.", "info")
                    }
                    className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3 text-left hover:border-primary transition-colors"
                  >
                    <MaterialIcon name="quiz" className="h-7 w-7 text-primary" />
                    <div>
                      <h3 className="font-label text-label-lg text-on-surface">
                        Frequently Asked Questions
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Orders, refunds, and delivery timelines
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      showToast("Reach Cooksy Support at support@cooksy.local.", "info")
                    }
                    className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3 text-left hover:border-primary transition-colors"
                  >
                    <MaterialIcon name="support_agent" className="h-7 w-7 text-primary" />
                    <div>
                      <h3 className="font-label text-label-lg text-on-surface">Contact Support</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Email or connect with our Kochi care desk
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        "Issue reporting unlocks alongside order history in Week 3.",
                        "info",
                      )
                    }
                    className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex items-center gap-3 text-left hover:border-primary transition-colors"
                  >
                    <MaterialIcon name="report_problem" className="h-7 w-7 text-accent" />
                    <div>
                      <h3 className="font-label text-label-lg text-on-surface">Report an Issue</h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        Missing items, quality concerns, or app bugs
                      </p>
                    </div>
                  </button>

                  <div className="rounded-xl border border-outline-variant bg-surface-subtle p-4 flex flex-col justify-center gap-2">
                    <Link
                      to="/shops"
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      Explore Verified Stores
                    </Link>
                    <Link
                      to="/cart"
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      Review Active Cart
                    </Link>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Delete Address Modal */}
      {pendingDeleteAddrId && (
        <dialog
          open
          aria-labelledby="delete-addr-heading"
          className="fixed inset-0 z-50 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setPendingDeleteAddrId(null)}
            className="absolute inset-0 bg-on-surface/50 cursor-default"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-outline-variant bg-surface-card p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-error-container text-error">
                <MaterialIcon name="delete_forever" />
              </span>
              <h2 id="delete-addr-heading" className="font-headline text-title-md text-on-surface">
                Delete Saved Address?
              </h2>
            </div>
            <p className="font-body text-body-md text-on-surface-muted">
              This address will be removed from your saved delivery locations.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteAddrId(null)}
                className="rounded-md border border-outline-variant bg-surface-card px-4 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAddress}
                className="rounded-md bg-error px-4 py-2 font-label text-label-md text-on-error hover:opacity-90"
              >
                Delete Address
              </button>
            </div>
          </div>
        </dialog>
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <dialog
          open
          aria-labelledby="logout-heading"
          className="fixed inset-0 z-50 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close logout modal"
            onClick={() => setShowLogoutModal(false)}
            className="absolute inset-0 bg-on-surface/50 cursor-default"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-outline-variant bg-surface-card p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-error-container text-error">
                <MaterialIcon name="logout" />
              </span>
              <h2 id="logout-heading" className="font-headline text-title-md text-on-surface">
                Are you sure you want to log out?
              </h2>
            </div>
            <p className="font-body text-body-md text-on-surface-muted">
              You will need to sign in again to access your saved addresses, wishlist, and cart.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="rounded-md border border-outline-variant bg-surface-card px-4 py-2 font-label text-label-md text-on-surface hover:bg-surface-subtle"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={performSignOut}
                className="rounded-md bg-error px-5 py-2 font-label text-label-md text-on-error hover:opacity-90"
              >
                Log Out
              </button>
            </div>
          </div>
        </dialog>
      )}

      <Footer />
    </div>
  );
}
