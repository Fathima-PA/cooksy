import { type ChangeEvent, type FormEvent, type MouseEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { CooksyLogo } from "../components/atoms/CooksyLogo";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { PortalRoleSwitcher } from "../components/molecules/PortalRoleSwitcher";
import {
  type FieldErrors,
  hasErrors,
  isValidEmail,
  validateFullName,
  validatePasswordStrength,
  validatePhone,
} from "../utils/form-validators";

const STEPS = [
  { id: "section-owner", num: 1, label: "Owner Info" },
  { id: "section-shop", num: 2, label: "Shop Details" },
  { id: "section-location", num: 3, label: "Location" },
  { id: "section-verification", num: 4, label: "Verification" },
  { id: "section-confirmation", num: 5, label: "Confirm" },
] as const;

export function ShopkeeperSignupPage() {
  const navigate = useNavigate();

  // Section 1: Owner (Identity Service)
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerMobile, setOwnerMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Section 2: Shop Info
  const [shopName, setShopName] = useState("");
  const [shopCategory, setShopCategory] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [shopEmail, setShopEmail] = useState("");
  const [shopDescription, setShopDescription] = useState("");

  // Section 3: Shop Location & Map Pin
  const [shopState, setShopState] = useState("Karnataka");
  const [shopDistrict, setShopDistrict] = useState("Bengaluru Urban");
  const [shopAddress, setShopAddress] = useState("");
  const [shopPincode, setShopPincode] = useState("");
  const [pinPos, setPinPos] = useState({ x: 50, y: 46, lat: "12.9716", lng: "77.5946" });

  // Section 4: Business Verification Files
  const [licenseDoc, setLicenseDoc] = useState("No file selected");
  const [idDoc, setIdDoc] = useState("No file selected");
  const [storefrontDoc, setStorefrontDoc] = useState("No file selected");

  // Section 5: Confirmation
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError("");
  };

  const handleMapClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(18, Math.min(88, ((event.clientY - rect.top) / rect.height) * 100));
    const lat = (12.95 + (1 - yPct / 100) * 0.05).toFixed(4);
    const lng = (77.57 + (xPct / 100) * 0.05).toFixed(4);
    setPinPos({ x: Number(xPct.toFixed(1)), y: Number(yPct.toFixed(1)), lat, lng });
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>,
    setter: (label: string) => void,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const kb = Math.round(file.size / 1024);
    const sizeLabel = kb > 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
    setter(`${file.name} · ${sizeLabel}`);
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};

    // Section 1
    const ownerNameErr = validateFullName(ownerName);
    if (ownerNameErr) errors.ownerName = ownerNameErr;

    if (!ownerEmail.trim()) {
      errors.ownerEmail = "Owner email address is required.";
    } else if (!isValidEmail(ownerEmail)) {
      errors.ownerEmail = "Please enter a valid email address.";
    }
    const ownerPhoneErr = validatePhone(ownerMobile, true);
    if (ownerPhoneErr) errors.ownerMobile = ownerPhoneErr;

    const pwErr = validatePasswordStrength(password);
    if (pwErr) errors.password = pwErr;

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    // Section 2
    if (shopName.trim().length < 2) {
      errors.shopName = "Shop name is required.";
    }
    if (!shopCategory) {
      errors.shopCategory = "Please select a shop category.";
    }
    const shopPhoneErr = validatePhone(shopPhone, true);
    if (shopPhoneErr) errors.shopPhone = shopPhoneErr;

    if (!shopEmail.trim()) {
      errors.shopEmail = "Shop email address is required.";
    } else if (!isValidEmail(shopEmail)) {
      errors.shopEmail = "Please enter a valid shop email address.";
    }

    // Section 3
    if (shopAddress.trim().length < 5) {
      errors.shopAddress = "Please enter your complete shop address.";
    }
    if (!/^[0-9]{6}$/.test(shopPincode.trim())) {
      errors.shopPincode = "Enter a valid 6-digit PIN code.";
    }

    // Section 5
    if (!acceptTerms) {
      errors.acceptTerms = "Please accept the Shopkeeper Terms and Conditions.";
    }
    if (!acceptPrivacy) {
      errors.acceptPrivacy = "Please acknowledge the Privacy Policy.";
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const errors = validate();
    setFieldErrors(errors);
    if (hasErrors(errors)) {
      setError("Please fix the highlighted fields above before submitting.");
      return;
    }

    const digitsOnlyPhone = ownerMobile.replace(/\D/g, "");
    setLoading(true);
    try {
      await identityApi.signup({
        fullName: ownerName.trim(),
        email: ownerEmail.trim(),
        phone: digitsOnlyPhone || undefined,
        password,
        confirmPassword,
        role: "SHOPKEEPER",
      });

      localStorage.setItem(
        `cooksy_shop_draft_${ownerEmail.trim().toLowerCase()}`,
        JSON.stringify({
          shopName: shopName.trim(),
          shopCategory,
          shopPhone: shopPhone.trim(),
          shopEmail: shopEmail.trim(),
          shopDescription: shopDescription.trim(),
          shopState,
          shopDistrict,
          shopAddress: shopAddress.trim(),
          shopPincode: shopPincode.trim(),
          coordinates: `${pinPos.lat}° N, ${pinPos.lng}° E`,
          documents: { licenseDoc, idDoc, storefrontDoc },
        }),
      );

      navigate(`/verify-otp?email=${encodeURIComponent(ownerEmail.trim())}&portal=SHOPKEEPER`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shopkeeper registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-surface-card border-b border-outline-variant sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link to="/shopkeeper/login" className="no-underline">
            <CooksyLogo tone="dark" />
          </Link>
          <p className="font-body text-body-md text-on-surface-muted">
            Existing shopkeeper account?
            <Link
              to="/shopkeeper/login"
              className="font-label text-label-lg text-primary hover:underline ml-1"
            >
              Sign In
            </Link>
          </p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-8">
        <div className="max-w-md">
          <PortalRoleSwitcher activeRole="SHOPKEEPER" mode="signup" />
        </div>

        <section className="flex flex-col gap-6">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">
              Register your grocery shop
            </h1>
            <p className="font-body text-body-lg text-on-surface-muted mt-1">
              Complete your shopkeeper profile, store details, and business verification to start
              receiving local grocery orders on Cooksy.
            </p>
          </div>

          <nav
            aria-label="Registration progress"
            className="bg-surface-card border border-outline-variant rounded-xl p-4 shadow-sm"
          >
            <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STEPS.map((step) => (
                <li key={step.id}>
                  <a
                    href={`#${step.id}`}
                    className="flex items-center gap-2 p-2 rounded-md bg-surface-subtle hover:bg-primary-container/40 text-on-surface transition-colors"
                  >
                    <span className="w-6 h-6 rounded-full bg-primary text-on-primary font-label text-label-sm flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="font-label text-label-sm">{step.label}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </section>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-8">
          {/* Section 1: Owner Information */}
          <article
            id="section-owner"
            className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 scroll-mt-24"
          >
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 1 of 5</span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Owner Information
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Primary account credentials stored securely in Cooksy Identity Service.
                </p>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="person" />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <IconInputField
                  id="owner-name"
                  label="Full name"
                  icon="badge"
                  placeholder="e.g., Priya Sharma"
                  value={ownerName}
                  errorText={fieldErrors.ownerName}
                  onChange={(e) => {
                    setOwnerName(e.target.value);
                    clearFieldError("ownerName");
                  }}
                />
              </div>
              <IconInputField
                id="owner-email"
                label="Email address"
                icon="mail"
                type="email"
                placeholder="priya@greenvalleymarket.com"
                value={ownerEmail}
                errorText={fieldErrors.ownerEmail}
                onChange={(e) => {
                  setOwnerEmail(e.target.value);
                  clearFieldError("ownerEmail");
                }}
              />
              <IconInputField
                id="owner-mobile"
                label="Mobile number"
                icon="call"
                type="tel"
                placeholder="9876543210"
                value={ownerMobile}
                errorText={fieldErrors.ownerMobile}
                onChange={(e) => {
                  setOwnerMobile(e.target.value);
                  clearFieldError("ownerMobile");
                }}
              />
              <IconInputField
                id="owner-password"
                label="Password"
                icon="lock"
                isPassword
                placeholder="Minimum 8 characters"
                helperText="Use uppercase, lowercase, and at least one number"
                value={password}
                errorText={fieldErrors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError("password");
                }}
              />
              <IconInputField
                id="owner-confirm-password"
                label="Confirm password"
                icon="lock_reset"
                isPassword
                placeholder="Re-enter your password"
                errorText={
                  fieldErrors.confirmPassword ??
                  (confirmPassword && confirmPassword !== password
                    ? "Passwords do not match."
                    : undefined)
                }
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearFieldError("confirmPassword");
                }}
              />
            </div>
          </article>

          {/* Section 2: Shop Information */}
          <article
            id="section-shop"
            className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 scroll-mt-24"
          >
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 2 of 5</span>
                <h2 className="font-headline text-headline-md text-on-surface">Shop Information</h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Public store profile shown to local Cooksy shoppers.
                </p>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="storefront" />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <IconInputField
                id="shop-name"
                label="Shop name"
                icon="store"
                placeholder="Green Valley Fresh Market"
                value={shopName}
                errorText={fieldErrors.shopName}
                onChange={(e) => {
                  setShopName(e.target.value);
                  clearFieldError("shopName");
                }}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="shop-category" className="font-label text-label-md text-on-surface">
                  Shop category
                </label>
                <div className="relative flex items-center">
                  <MaterialIcon
                    name="category"
                    className="pointer-events-none absolute left-3.5 z-10 text-on-surface-muted"
                  />
                  <select
                    id="shop-category"
                    value={shopCategory}
                    onChange={(e) => {
                      setShopCategory(e.target.value);
                      clearFieldError("shopCategory");
                    }}
                    className={`w-full rounded-md border bg-surface-card py-3 pl-11 pr-8 font-body text-body-md text-on-surface focus:outline-none focus:ring-2 ${
                      fieldErrors.shopCategory
                        ? "border-error focus:border-error focus:ring-error/20"
                        : "border-outline-variant focus:border-primary focus:ring-primary/20"
                    }`}
                  >
                    <option value="">Select a grocery category</option>
                    <option value="organic">Organic &amp; Farm Produce</option>
                    <option value="supermarket">Neighborhood Supermarket</option>
                    <option value="specialty">Specialty &amp; Artisanal Grocery</option>
                    <option value="dairy-bakery">Dairy, Eggs &amp; Fresh Bakery</option>
                    <option value="pantry">Bulk Grains &amp; Pantry Staples</option>
                  </select>
                </div>
                {fieldErrors.shopCategory && (
                  <span className="font-body text-body-sm text-error">
                    {fieldErrors.shopCategory}
                  </span>
                )}
              </div>

              <IconInputField
                id="shop-phone"
                label="Shop contact number"
                icon="phone_in_talk"
                type="tel"
                placeholder="9845011223"
                value={shopPhone}
                errorText={fieldErrors.shopPhone}
                onChange={(e) => {
                  setShopPhone(e.target.value);
                  clearFieldError("shopPhone");
                }}
              />

              <IconInputField
                id="shop-email"
                label="Shop email"
                icon="alternate_email"
                type="email"
                placeholder="orders@greenvalleymarket.com"
                value={shopEmail}
                errorText={fieldErrors.shopEmail}
                onChange={(e) => {
                  setShopEmail(e.target.value);
                  clearFieldError("shopEmail");
                }}
              />

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="shop-description"
                  className="font-label text-label-md text-on-surface"
                >
                  Shop description (optional)
                </label>
                <textarea
                  id="shop-description"
                  rows={3}
                  placeholder="Describe your store's fresh produce, specialties, and delivery hours..."
                  value={shopDescription}
                  onChange={(e) => setShopDescription(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-card px-4 py-3 font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </article>

          {/* Section 3: Shop Location */}
          <article
            id="section-location"
            className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 scroll-mt-24"
          >
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 3 of 5</span>
                <h2 className="font-headline text-headline-md text-on-surface">Shop Location</h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Set your storefront address and click on the map to adjust your pin.
                </p>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="location_on" />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="shop-state" className="font-label text-label-md text-on-surface">
                  State
                </label>
                <select
                  id="shop-state"
                  value={shopState}
                  onChange={(e) => setShopState(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-card px-4 py-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="Karnataka">Karnataka</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Tamil Nadu">Tamil Nadu</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Kerala">Kerala</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="shop-district" className="font-label text-label-md text-on-surface">
                  District
                </label>
                <select
                  id="shop-district"
                  value={shopDistrict}
                  onChange={(e) => setShopDistrict(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-card px-4 py-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="Bengaluru Urban">Bengaluru Urban</option>
                  <option value="Bengaluru Rural">Bengaluru Rural</option>
                  <option value="Mysuru">Mysuru</option>
                  <option value="Ernakulam">Ernakulam</option>
                </select>
              </div>

              <IconInputField
                id="shop-address"
                label="Complete shop address"
                icon="location_on"
                placeholder="42, 12th Main Road, Indiranagar"
                value={shopAddress}
                errorText={fieldErrors.shopAddress}
                onChange={(e) => {
                  setShopAddress(e.target.value);
                  clearFieldError("shopAddress");
                }}
              />

              <IconInputField
                id="shop-pincode"
                label="PIN code"
                icon="pin_drop"
                inputMode="numeric"
                maxLength={6}
                placeholder="560038"
                value={shopPincode}
                errorText={fieldErrors.shopPincode}
                onChange={(e) => {
                  setShopPincode(e.target.value);
                  clearFieldError("shopPincode");
                }}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md text-on-surface">
                  Interactive map location selector
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-body-sm text-primary bg-primary-container/50 px-2.5 py-1 rounded-sm">
                    {pinPos.lat}° N, {pinPos.lng}° E
                  </span>
                  <button
                    type="button"
                    onClick={() => setPinPos({ x: 50, y: 46, lat: "12.9716", lng: "77.5946" })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-outline-variant bg-surface-card hover:bg-surface-subtle font-label text-label-sm"
                  >
                    <MaterialIcon name="my_location" className="text-primary" />
                    <span>Reset Pin</span>
                  </button>
                </div>
              </div>

              <div
                onClick={handleMapClick}
                onKeyDown={() => {}}
                role="application"
                aria-label="Interactive shop location map"
                className="relative w-full h-56 rounded-lg border border-outline-variant bg-surface-subtle overflow-hidden cursor-crosshair select-none"
              >
                <svg
                  className="w-full h-full block"
                  viewBox="0 0 800 320"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <title>Interactive storefront map grid</title>
                  <rect width="800" height="320" fill="#F0F5ED" />
                  <rect x="60" y="36" width="140" height="84" rx="12" fill="#DAE6D9" />
                  <rect x="560" y="180" width="180" height="100" rx="12" fill="#DAE6D9" />
                  <rect x="240" y="42" width="120" height="72" rx="8" fill="#E5EAE2" />
                  <rect x="400" y="42" width="130" height="72" rx="8" fill="#E5EAE2" />
                  <path
                    d="M0 140 H800 M220 0 V320 M380 0 V320 M550 0 V320"
                    stroke="#FFFFFF"
                    strokeWidth="12"
                  />
                </svg>

                <div
                  style={{ left: `${pinPos.x}%`, top: `${pinPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
                >
                  <span className="bg-primary text-on-primary font-label text-label-sm px-2.5 py-1 rounded-md shadow-md whitespace-nowrap mb-1">
                    Your Shop Pin
                  </span>
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md border-2 border-surface-card">
                    <MaterialIcon name="storefront" />
                  </span>
                </div>
              </div>
            </div>
          </article>

          {/* Section 4: Business Verification */}
          <article
            id="section-verification"
            className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5 scroll-mt-24"
          >
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 4 of 5</span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Business Verification
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Attach shop license, owner ID proof, and storefront image (S3 upload in Week 2).
                </p>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="verified_user" />
              </div>
            </header>

            {[
              {
                id: "doc-license",
                title: "Shop license (FSSAI / Trade)",
                icon: "description",
                value: licenseDoc,
                setter: setLicenseDoc,
              },
              {
                id: "doc-id",
                title: "Owner identity proof",
                icon: "id_card",
                value: idDoc,
                setter: setIdDoc,
              },
              {
                id: "doc-front",
                title: "Shop storefront image",
                icon: "storefront",
                value: storefrontDoc,
                setter: setStorefrontDoc,
              },
            ].map((doc) => (
              <div
                key={doc.id}
                className="border border-outline-variant rounded-lg p-4 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <MaterialIcon name={doc.icon} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-label text-label-lg text-on-surface">{doc.title}</h3>
                    <p className="font-body text-body-sm text-on-surface-muted truncate">
                      {doc.value}
                    </p>
                  </div>
                </div>
                <label
                  htmlFor={doc.id}
                  className="px-3.5 py-2 rounded-md border border-outline-variant bg-surface-card hover:bg-surface-subtle font-label text-label-sm text-primary cursor-pointer self-start sm:self-center shrink-0"
                >
                  Choose File
                  <input
                    id={doc.id}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(e) => handleFileChange(e, doc.setter)}
                  />
                </label>
              </div>
            ))}
          </article>

          {/* Section 5: Confirmation */}
          <article
            id="section-confirmation"
            className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5 scroll-mt-24"
          >
            <header className="border-b border-outline-variant pb-4">
              <span className="font-label text-label-sm text-primary">Section 5 of 5</span>
              <h2 className="font-headline text-headline-md text-on-surface">Confirmation</h2>
              <p className="font-body text-body-md text-on-surface-muted">
                Review our shopkeeper partner policies and create your store account.
              </p>
            </header>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="accept-terms"
                className="inline-flex items-start gap-2.5 cursor-pointer select-none"
              >
                <input
                  id="accept-terms"
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => {
                    setAcceptTerms(e.target.checked);
                    clearFieldError("acceptTerms");
                  }}
                  className="mt-0.5 h-4 w-4 rounded-sm border-outline text-primary focus:ring-primary"
                />
                <span className="font-body text-body-md text-on-surface">
                  I agree to the Cooksy{" "}
                  <span className="text-primary font-medium">Terms and Conditions</span> for grocery
                  shopkeepers.
                </span>
              </label>
              {fieldErrors.acceptTerms && (
                <span className="font-body text-body-sm text-error">{fieldErrors.acceptTerms}</span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="accept-privacy"
                className="inline-flex items-start gap-2.5 cursor-pointer select-none"
              >
                <input
                  id="accept-privacy"
                  type="checkbox"
                  checked={acceptPrivacy}
                  onChange={(e) => {
                    setAcceptPrivacy(e.target.checked);
                    clearFieldError("acceptPrivacy");
                  }}
                  className="mt-0.5 h-4 w-4 rounded-sm border-outline text-primary focus:ring-primary"
                />
                <span className="font-body text-body-md text-on-surface">
                  I acknowledge the <span className="text-primary font-medium">Privacy Policy</span>{" "}
                  and consent to business verification checks.
                </span>
              </label>
              {fieldErrors.acceptPrivacy && (
                <span className="font-body text-body-sm text-error">
                  {fieldErrors.acceptPrivacy}
                </span>
              )}
            </div>

            <AlertBanner type="error" message={error} />

            <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-outline-variant">
              <p className="font-body text-body-md text-on-surface-muted">
                Existing account?
                <Link
                  to="/shopkeeper/login"
                  className="font-label text-label-lg text-primary hover:underline ml-1"
                >
                  Sign In
                </Link>
              </p>

              <Button
                type="submit"
                fullWidth={false}
                isLoading={loading}
                loadingText="Creating Shop Account..."
              >
                <MaterialIcon name="storefront" />
                <span>Create Shop Account</span>
              </Button>
            </footer>
          </article>
        </form>
      </main>
    </div>
  );
}
