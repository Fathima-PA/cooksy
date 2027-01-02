import { type ChangeEvent, type FormEvent, type MouseEvent, useEffect, useState } from "react";
import type { PublicUser } from "../../types/identity";
import type { ShopDto } from "../../types/marketplace";
import { MaterialIcon } from "../atoms/MaterialIcon";

export interface ShopDraft {
  shopName?: string;
  shopCategory?: string;
  shopPhone?: string;
  shopEmail?: string;
  shopDescription?: string;
  shopState?: string;
  shopDistrict?: string;
  shopAddress?: string;
  shopPincode?: string;
}

interface DaySchedule {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

interface MyShopSectionProps {
  user: PublicUser;
  shop: ShopDto | null;
  draft: ShopDraft | null;
  uploadingImage: boolean;
  savingShop: boolean;
  onUploadImage: (
    event: ChangeEvent<HTMLInputElement>,
    folder: "products" | "shops",
    onUploaded: (url: string) => void,
  ) => Promise<void>;
  onSaveShop: (payload: Record<string, unknown>) => Promise<void>;
  onToggleShopOpen: () => Promise<void>;
  onResetFromServer: () => void;
  onGoToProducts: () => void;
}

const DEFAULT_SCHEDULE: DaySchedule[] = [
  { day: "Monday", open: "08:00", close: "21:00", closed: false },
  { day: "Tuesday", open: "08:00", close: "21:00", closed: false },
  { day: "Wednesday", open: "08:00", close: "21:00", closed: false },
  { day: "Thursday", open: "08:00", close: "21:00", closed: false },
  { day: "Friday", open: "08:00", close: "21:30", closed: false },
  { day: "Saturday", open: "08:00", close: "21:30", closed: false },
  { day: "Sunday", open: "09:00", close: "20:00", closed: false },
];

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "CK"
  );
}

function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const hNum = Number(hStr);
  if (!Number.isFinite(hNum)) return time24;
  const period = hNum >= 12 ? "PM" : "AM";
  const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
  return `${String(h12).padStart(2, "0")}:${mStr ?? "00"} ${period}`;
}

export function MyShopSection({
  user,
  shop,
  draft,
  uploadingImage,
  savingShop,
  onUploadImage,
  onSaveShop,
  onToggleShopOpen,
  onResetFromServer,
  onGoToProducts,
}: MyShopSectionProps) {
  const [shopName, setShopName] = useState("");
  const [category, setCategory] = useState("organic");
  const [description, setDescription] = useState("");
  const [ownerName, setOwnerName] = useState(user.fullName);
  const [shopEmail, setShopEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [state, setState] = useState("Karnataka");
  const [district, setDistrict] = useState("Bengaluru Urban");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [latitude, setLatitude] = useState<number>(12.9716);
  const [longitude, setLongitude] = useState<number>(77.5946);
  const [operatingHours, setOperatingHours] = useState("08:00 AM - 09:00 PM");
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [minOrderAmount, setMinOrderAmount] = useState("100");
  const [deliveryFee, setDeliveryFee] = useState("25");
  const [logoUrl, setLogoUrl] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [licenseDocUrl, setLicenseDocUrl] = useState("");
  const [idDocUrl, setIdDocUrl] = useState("");

  const [schedule, setSchedule] = useState<DaySchedule[]>(DEFAULT_SCHEDULE);
  const [pinPosition, setPinPosition] = useState({ x: 52, y: 52 });
  const [scheduleNote, setScheduleNote] = useState("");

  useEffect(() => {
    if (shop) {
      setShopName(shop.shopName);
      setCategory(shop.category);
      setDescription(shop.description ?? "");
      setOwnerName(shop.ownerName);
      setShopEmail(shop.email);
      setPhone(shop.phone);
      setState(shop.state);
      setDistrict(shop.district);
      setAddress(shop.address);
      setPincode(shop.pincode);
      setLatitude(shop.latitude ?? 12.9716);
      setLongitude(shop.longitude ?? 77.5946);
      setOperatingHours(shop.operatingHours);
      setDeliveryAvailable(shop.deliveryAvailable);
      setPickupAvailable(shop.pickupAvailable);
      setMinOrderAmount(String(shop.minOrderAmount));
      setDeliveryFee(String(shop.deliveryFee));
      setLogoUrl(shop.logoUrl ?? "");
      setCoverImageUrl(shop.coverImageUrl || shop.storefrontImageUrl || "");
      setLicenseDocUrl(shop.licenseDocUrl ?? "");
      setIdDocUrl(shop.idDocUrl ?? "");
      return;
    }

    if (draft) {
      setShopName(draft.shopName ?? "");
      setCategory(draft.shopCategory || "organic");
      setDescription(draft.shopDescription ?? "");
      setShopEmail(draft.shopEmail ?? user.email);
      setPhone(draft.shopPhone ?? user.phone ?? "");
      setState(draft.shopState ?? "Karnataka");
      setDistrict(draft.shopDistrict ?? "Bengaluru Urban");
      setAddress(draft.shopAddress ?? "");
      setPincode(draft.shopPincode ?? "");
    } else {
      setShopEmail(user.email);
      setPhone(user.phone ?? "");
    }
  }, [draft, shop, user.email, user.phone]);

  const handleCopyMonday = () => {
    const mon = schedule[0];
    setSchedule((prev) =>
      prev.map((row, idx) =>
        idx === 0 || row.closed ? row : { ...row, open: mon.open, close: mon.close },
      ),
    );
    const formatted = `${formatTime12h(mon.open)} - ${formatTime12h(mon.close)}`;
    setOperatingHours(formatted);
    setScheduleNote(`Copied Monday hours (${formatted}) to all open days.`);
  };

  const handleUpdateSchedule = (index: number, patch: Partial<DaySchedule>) => {
    setSchedule((prev) => {
      const next = prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row));
      if (index === 0 && !next[0].closed) {
        setOperatingHours(`${formatTime12h(next[0].open)} - ${formatTime12h(next[0].close)}`);
      }
      return next;
    });
  };

  const handleMapClick = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(20, Math.min(88, ((event.clientY - rect.top) / rect.height) * 100));
    setPinPosition({ x: Number(xPct.toFixed(1)), y: Number(yPct.toFixed(1)) });
    setLatitude(Number((12.95 + (1 - yPct / 100) * 0.05).toFixed(4)));
    setLongitude(Number((77.57 + (xPct / 100) * 0.05).toFixed(4)));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSaveShop({
      ownerName: ownerName.trim(),
      shopName: shopName.trim(),
      category: category.trim(),
      phone: phone.replace(/\D/g, ""),
      email: shopEmail.trim(),
      description: description.trim() || undefined,
      state: state.trim(),
      district: district.trim(),
      address: address.trim(),
      pincode: pincode.trim(),
      latitude,
      longitude,
      operatingHours: operatingHours.trim() || "08:00 AM - 09:00 PM",
      deliveryAvailable,
      pickupAvailable,
      minOrderAmount: Number(minOrderAmount) || 0,
      deliveryFee: Number(deliveryFee) || 0,
      logoUrl: logoUrl.trim() || undefined,
      coverImageUrl: coverImageUrl.trim() || undefined,
      storefrontImageUrl: coverImageUrl.trim() || undefined,
      licenseDocUrl: licenseDocUrl.trim() || undefined,
      idDocUrl: idDocUrl.trim() || undefined,
    });
  };

  const heroBanner = coverImageUrl || "/images/home-hero.jpg";

  return (
    <div className="flex flex-col gap-8 max-w-6xl w-full mx-auto">
      {/* 1. Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-display-lg-mobile sm:text-headline-lg text-light-on-surface">
            My Shop
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage your store information, operating schedule, and availability.
          </p>
        </div>
        <a
          href="#basic-info"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container font-label text-label-lg transition-colors"
        >
          <MaterialIcon name="edit" />
          <span>Edit Shop</span>
        </a>
      </div>

      {/* 2. Shop Profile Overview Card */}
      <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl overflow-hidden shadow-sm">
        <div className="relative h-44 sm:h-52 w-full bg-light-surface-container-low">
          <img
            src={heroBanner}
            alt={shopName || "Shop storefront cover"}
            className="w-full h-full object-cover block"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={shopName || "Shop logo"}
                  className="w-16 h-16 rounded-xl object-cover border-2 border-light-surface-container-lowest shadow-md shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-light-primary text-light-on-primary border-2 border-light-surface-container-lowest shadow-md flex items-center justify-center shrink-0">
                  <span className="font-display text-headline-md">
                    {getInitials(shopName || "Cooksy")}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {shopName || "Your Grocery Store"}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      shop?.status === "APPROVED"
                        ? "bg-light-secondary-container text-light-on-secondary-container"
                        : "bg-warning-container text-on-warning-container"
                    }`}
                  >
                    <MaterialIcon
                      name={shop?.status === "APPROVED" ? "verified" : "pending_actions"}
                    />
                    <span>
                      {shop?.status === "APPROVED"
                        ? "Verified Shop"
                        : shop?.status === "PENDING"
                          ? "Pending Approval"
                          : shop?.status === "REJECTED"
                            ? "Rejected"
                            : "Not Submitted"}
                    </span>
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant capitalize">
                  {category || "Organic & Farm Produce"}
                </p>
              </div>
            </div>

            {shop && (
              <button
                type="button"
                onClick={() => void onToggleShopOpen()}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-label text-label-sm self-start sm:self-center transition-colors ${
                  shop.isOpen
                    ? "bg-light-secondary-container text-light-on-secondary-container"
                    : "bg-light-surface-container-high text-light-on-surface-variant"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    shop.isOpen ? "bg-light-primary" : "bg-light-outline"
                  }`}
                  aria-hidden="true"
                />
                <span>{shop.isOpen ? "Open for Orders" : "Store Closed"}</span>
              </button>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-light-outline-variant/40">
            <div className="flex flex-col gap-0.5">
              <dt className="font-label text-label-sm text-light-on-surface-variant">Shop ID</dt>
              <dd className="font-mono text-body-md text-light-on-surface tabular-nums">
                {shop ? `SHP-${shop.id.slice(0, 8).toUpperCase()}` : "NEW-SHOP"}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Store Status
              </dt>
              <dd className="font-label text-label-md text-light-primary">
                {shop
                  ? `${shop.status} · ${shop.isOpen ? "Accepting Orders" : "Paused"}`
                  : "Fill form below to submit"}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Member Since
              </dt>
              <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                {shop ? new Date(shop.createdAt).toLocaleDateString() : "Today"}
              </dd>
            </div>
          </dl>
        </div>
      </article>

      {/* Form Wrapping Sections 3–10 */}
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-8">
        {/* 3. Basic Shop Information */}
        <article
          id="basic-info"
          className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 scroll-mt-24"
        >
          <header className="border-b border-light-outline-variant/40 pb-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Basic Shop Information
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Core store details and branding displayed to Cooksy shoppers.
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Shop name</span>
              <input
                required
                type="text"
                placeholder="e.g., Green Valley Fresh Market"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Shop category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              >
                <option value="organic">Organic &amp; Farm Produce</option>
                <option value="supermarket">Neighborhood Supermarket</option>
                <option value="vegetables">Vegetable Shop</option>
                <option value="fruits">Fruit Corner</option>
                <option value="dairy">Dairy &amp; Fresh Bakery</option>
                <option value="meat">Meat &amp; Seafood</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="font-label text-label-md text-light-on-surface">
                Shop description
              </span>
              <textarea
                rows={3}
                placeholder="Describe your fresh produce, specialties, and local delivery promise..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            {/* Shop Logo Upload */}
            <div className="flex items-center justify-between gap-2 p-3 rounded-lg border border-light-outline-variant/60 bg-light-surface">
              <div className="flex items-center gap-3 min-w-0">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Shop logo preview"
                    className="w-10 h-10 rounded-md object-cover shrink-0 border border-light-outline-variant/40"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center font-display text-title-md shrink-0">
                    {getInitials(shopName || "CK")}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface">Shop logo</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {logoUrl ? "Logo uploaded" : "PNG or JPG square icon"}
                  </p>
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-primary cursor-pointer shrink-0">
                {uploadingImage ? "..." : "Upload"}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  onChange={(e) => void onUploadImage(e, "shops", setLogoUrl)}
                />
              </label>
            </div>

            {/* Cover Image Upload */}
            <div className="flex items-center justify-between gap-2 p-3 rounded-lg border border-light-outline-variant/60 bg-light-surface">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={heroBanner}
                  alt="Cover preview"
                  className="w-14 h-10 rounded-md object-cover shrink-0 border border-light-outline-variant/40"
                />
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface">Cover image</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {coverImageUrl ? "Storefront uploaded" : "Default Cooksy banner"}
                  </p>
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-primary cursor-pointer shrink-0">
                {uploadingImage ? "..." : "Upload"}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  onChange={(e) => void onUploadImage(e, "shops", setCoverImageUrl)}
                />
              </label>
            </div>
          </div>
        </article>

        {/* 4. Contact Information & 5. Shop Address */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
            <header className="border-b border-light-outline-variant/40 pb-4">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Contact Information
              </h2>
            </header>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Owner name</span>
                <input
                  required
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Business email
                </span>
                <input
                  required
                  type="email"
                  value={shopEmail}
                  onChange={(e) => setShopEmail(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Primary phone number (10-15 digits)
                </span>
                <input
                  required
                  type="tel"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
            </div>
          </article>

          <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
            <header className="border-b border-light-outline-variant/40 pb-4">
              <h2 className="font-headline text-title-lg text-light-on-surface">Shop Address</h2>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">State</span>
                <input
                  required
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">District</span>
                <input
                  required
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  PIN code (6 digits)
                </span>
                <input
                  required
                  type="text"
                  placeholder="560038"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-mono text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Operating Hours Summary
                </span>
                <input
                  required
                  type="text"
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="font-label text-label-md text-light-on-surface">
                  Full shop address
                </span>
                <input
                  required
                  type="text"
                  placeholder="42, 12th Main Road, HAL 2nd Stage..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </label>
            </div>

            {/* Interactive Map Pin Selector */}
            <button
              type="button"
              onClick={handleMapClick}
              aria-label="Click on map to pick store coordinates"
              className="relative w-full h-44 rounded-lg border border-light-outline-variant bg-light-surface-container-low overflow-hidden cursor-crosshair text-left"
            >
              <svg
                className="w-full h-full block"
                viewBox="0 0 600 200"
                preserveAspectRatio="xMidYMid slice"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <title>Store location map grid</title>
                <rect width="600" height="200" fill="#F0F5ED" />
                <rect x="40" y="24" width="110" height="54" rx="8" fill="#DAE6D9" />
                <rect x="190" y="24" width="120" height="54" rx="8" fill="#E5EAE2" />
                <rect x="350" y="24" width="120" height="54" rx="8" fill="#E5EAE2" />
                <rect x="40" y="110" width="110" height="64" rx="8" fill="#E5EAE2" />
                <rect x="190" y="110" width="120" height="64" rx="8" fill="#DAE6D9" />
                <rect x="350" y="110" width="120" height="64" rx="8" fill="#E5EAE2" />
                <path d="M0 94 H600" stroke="#FFFFFF" strokeWidth="10" />
                <path d="M170 0 V200" stroke="#FFFFFF" strokeWidth="10" />
                <path d="M330 0 V200" stroke="#FFFFFF" strokeWidth="10" />
              </svg>
              <span
                style={{ left: `${pinPosition.x}%`, top: `${pinPosition.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
              >
                <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-md border-2 border-light-surface-container-lowest">
                  <MaterialIcon name="location_on" />
                </span>
              </span>
              <span className="absolute bottom-2 left-2 bg-light-surface-container-lowest/95 px-2.5 py-1 rounded-md border border-light-outline-variant/60 font-mono text-body-sm text-light-on-surface">
                {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E (Click map to adjust pin)
              </span>
            </button>
          </article>
        </div>

        {/* 6. Operating Hours (7-Day Weekly Schedule Editor) */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant/40 pb-4">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Operating Hours
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Set daily opening and closing times for store pickup and deliveries.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyMonday}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-primary transition-colors"
            >
              <MaterialIcon name="content_copy" className="h-4 w-4" />
              <span>Copy Monday to all open days</span>
            </button>
          </header>

          {scheduleNote && (
            <p className="font-label text-label-sm text-light-primary bg-light-secondary-container/50 rounded-md px-3 py-2">
              {scheduleNote}
            </p>
          )}

          <div className="flex flex-col divide-y divide-light-outline-variant/40">
            {schedule.map((row, idx) => (
              <div key={row.day} className="py-3 flex flex-wrap items-center justify-between gap-4">
                <span className="w-28 font-title text-title-md text-light-on-surface">
                  {row.day}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="time"
                    disabled={row.closed}
                    value={row.open}
                    onChange={(e) => handleUpdateSchedule(idx, { open: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-body-sm text-light-on-surface disabled:opacity-45"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">to</span>
                  <input
                    type="time"
                    disabled={row.closed}
                    value={row.close}
                    onChange={(e) => handleUpdateSchedule(idx, { close: e.target.value })}
                    className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-body-sm text-light-on-surface disabled:opacity-45"
                  />
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.closed}
                    onChange={(e) => handleUpdateSchedule(idx, { closed: e.target.checked })}
                    className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Closed
                  </span>
                </label>
              </div>
            ))}
          </div>
        </article>

        {/* 7. Shop Availability & 8. Delivery Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
            <header className="border-b border-light-outline-variant/40 pb-4">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Shop Availability
              </h2>
            </header>

            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4 p-3 rounded-lg bg-light-surface border border-light-outline-variant/50">
                <div>
                  <span className="font-title text-title-md text-light-on-surface block">
                    {shop?.isOpen ? "Shop Open" : "Shop Closed"}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Accept incoming customer orders now
                  </span>
                </div>
                {shop && (
                  <button
                    type="button"
                    onClick={() => void onToggleShopOpen()}
                    className="px-3.5 py-1.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-primary hover:bg-light-surface-container-low"
                  >
                    {shop.isOpen ? "Pause Orders" : "Open Store"}
                  </button>
                )}
              </div>

              <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-light-surface border border-light-outline-variant/50 cursor-pointer">
                <div>
                  <span className="font-title text-title-md text-light-on-surface block">
                    Store Pickup Available
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Allow customers to collect orders directly at counter
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={pickupAvailable}
                  onChange={(e) => setPickupAvailable(e.target.checked)}
                  className="w-5 h-5 rounded-sm border-light-outline-variant text-light-primary focus:ring-2 focus:ring-light-primary/30 cursor-pointer"
                />
              </label>
            </div>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-4">
            <header className="border-b border-light-outline-variant/40 pb-4">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Delivery Settings
              </h2>
            </header>

            <div className="flex flex-col gap-4">
              <label className="flex items-center justify-between gap-4 p-3 rounded-lg bg-light-surface border border-light-outline-variant/50 cursor-pointer">
                <div>
                  <span className="font-title text-title-md text-light-on-surface block">
                    Enable local delivery
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Allow Cooksy delivery partners to pick up orders
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="w-5 h-5 rounded-sm border-light-outline-variant text-light-primary focus:ring-2 focus:ring-light-primary/30 cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Minimum order amount (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-mono text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-light-on-surface">
                    Delivery fee (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2.5 font-mono text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </article>
        </div>

        {/* 9. Verification Information */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant/40 pb-4">
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Verification Information
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Trade license &amp; ID documents verified by the Cooksy Admin team.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-primary cursor-pointer transition-colors">
                <MaterialIcon name="upload_file" />
                <span>{licenseDocUrl ? "Update Trade License" : "Upload Trade License"}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  onChange={(e) => void onUploadImage(e, "shops", setLicenseDocUrl)}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-primary cursor-pointer transition-colors">
                <MaterialIcon name="id_card" />
                <span>{idDocUrl ? "Update Owner ID" : "Upload Owner ID"}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="sr-only"
                  onChange={(e) => void onUploadImage(e, "shops", setIdDocUrl)}
                />
              </label>
            </div>
          </header>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Shop approval status
              </dt>
              <dd className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary">
                <MaterialIcon name="check_circle" />
                <span>{shop?.status ?? "Not Submitted"}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Uploaded documents
              </dt>
              <dd className="font-body text-body-md text-light-on-surface">
                {licenseDocUrl || idDocUrl
                  ? `${licenseDocUrl ? "License Ready" : ""}${licenseDocUrl && idDocUrl ? " · " : ""}${idDocUrl ? "ID Ready" : ""}`
                  : "Optional in dev mode"}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Last updated
              </dt>
              <dd className="font-body text-body-md text-light-on-surface tabular-nums">
                {shop ? new Date(shop.updatedAt).toLocaleDateString() : "—"}
              </dd>
            </div>
          </dl>
        </article>

        {/* 10. Bottom Actions */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-sm">
          <button
            type="button"
            onClick={onGoToProducts}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface transition-colors"
          >
            <MaterialIcon name="grocery" />
            <span>Manage Products</span>
          </button>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onResetFromServer}
              className="inline-flex items-center justify-center px-6 py-3 rounded-md border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingShop}
              className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-md bg-light-primary text-light-on-primary shadow-sm hover:bg-light-primary-container disabled:opacity-60 font-label text-label-lg transition-colors"
            >
              <MaterialIcon name="save" />
              <span>
                {savingShop ? "Saving..." : shop ? "Save Changes" : "Submit Shop for Approval"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
