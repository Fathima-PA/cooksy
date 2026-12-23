import { type FormEvent, useState } from "react";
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

export function DeliverySignupPage() {
  const navigate = useNavigate();

  // Partner Identity fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Delivery Partner Vehicle & City fields
  const [vehicleType, setVehicleType] = useState("Two-Wheeler");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [serviceAddress, setServiceAddress] = useState("");

  const [acceptTerms, setAcceptTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError("");
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};

    const nameErr = validateFullName(fullName);
    if (nameErr) errors.fullName = nameErr;

    if (!email.trim()) {
      errors.email = "Email address is required.";
    } else if (!isValidEmail(email)) {
      errors.email = "Please enter a valid email address.";
    }

    const phoneErr = validatePhone(phone, true);
    if (phoneErr) errors.phone = phoneErr;

    const pwErr = validatePasswordStrength(password);
    if (pwErr) errors.password = pwErr;

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (vehicleNumber.trim().length < 4) {
      errors.vehicleNumber = "Please enter your vehicle registration number.";
    }
    if (licenseNumber.trim().length < 5) {
      errors.licenseNumber = "Please enter a valid driving license number.";
    }
    if (serviceAddress.trim().length < 3) {
      errors.serviceAddress = "Please enter your city or service area.";
    }
    if (!acceptTerms) {
      errors.acceptTerms = "Please accept the Delivery Partner Guidelines & Privacy Policy.";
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

    const digitsOnlyPhone = phone.replace(/\D/g, "");
    setLoading(true);
    try {
      await identityApi.signup({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: digitsOnlyPhone || undefined,
        password,
        confirmPassword,
        role: "DELIVERY_PARTNER",
      });

      localStorage.setItem(
        `cooksy_delivery_draft_${email.trim().toLowerCase()}`,
        JSON.stringify({
          vehicleType,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          licenseNumber: licenseNumber.trim().toUpperCase(),
          serviceAddress: serviceAddress.trim(),
        }),
      );

      navigate(`/verify-otp?email=${encodeURIComponent(email.trim())}&portal=DELIVERY_PARTNER`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delivery partner registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-surface-card border-b border-outline-variant sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link to="/delivery/login" className="no-underline">
            <CooksyLogo tone="dark" />
          </Link>
          <p className="font-body text-body-md text-on-surface-muted">
            Already registered?
            <Link
              to="/delivery/login"
              className="font-label text-label-lg text-primary hover:underline ml-1"
            >
              Partner Sign In
            </Link>
          </p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-8">
        <div className="max-w-md">
          <PortalRoleSwitcher activeRole="DELIVERY_PARTNER" mode="signup" />
        </div>

        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Register as a Delivery Partner
          </h1>
          <p className="font-body text-body-lg text-on-surface-muted mt-1">
            Enter your account credentials and vehicle details to deliver fresh Cooksy orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
          <article className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 1 of 2</span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Personal &amp; Account Details
                </h2>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="person" />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <IconInputField
                  id="dp-fullname"
                  label="Full name"
                  icon="badge"
                  placeholder="e.g., Rohan Kapoor"
                  value={fullName}
                  errorText={fieldErrors.fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    clearFieldError("fullName");
                  }}
                />
              </div>
              <IconInputField
                id="dp-email"
                label="Email address"
                icon="mail"
                type="email"
                placeholder="rohan.kapoor@cooksy.com"
                value={email}
                errorText={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
              />
              <IconInputField
                id="dp-phone"
                label="Mobile number"
                icon="call"
                type="tel"
                placeholder="9876543210"
                value={phone}
                errorText={fieldErrors.phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearFieldError("phone");
                }}
              />
              <IconInputField
                id="dp-password"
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
                id="dp-confirm-password"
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

          <article className="bg-surface-card border border-outline-variant rounded-xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
            <header className="flex items-start justify-between border-b border-outline-variant pb-4">
              <div>
                <span className="font-label text-label-sm text-primary">Section 2 of 2</span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Vehicle &amp; Delivery Information
                </h2>
              </div>
              <div className="w-10 h-10 rounded-md bg-primary-container text-primary flex items-center justify-center shrink-0">
                <MaterialIcon name="two_wheeler" />
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dp-vehicle-type"
                  className="font-label text-label-md text-on-surface"
                >
                  Vehicle type
                </label>
                <div className="relative flex items-center">
                  <MaterialIcon
                    name="two_wheeler"
                    className="pointer-events-none absolute left-3.5 z-10 text-on-surface-muted"
                  />
                  <select
                    id="dp-vehicle-type"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-card py-3 pl-11 pr-8 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="Two-Wheeler">Two-Wheeler</option>
                    <option value="Electric Scooter">Electric Scooter</option>
                    <option value="Bicycle">Bicycle</option>
                    <option value="Mini Van">Mini Van</option>
                  </select>
                </div>
              </div>

              <IconInputField
                id="dp-vehicle-number"
                label="Vehicle plate number"
                icon="local_shipping"
                placeholder="KA-01-AB-1234"
                value={vehicleNumber}
                errorText={fieldErrors.vehicleNumber}
                onChange={(e) => {
                  setVehicleNumber(e.target.value);
                  clearFieldError("vehicleNumber");
                }}
              />

              <IconInputField
                id="dp-license"
                label="Driving license number"
                icon="id_card"
                placeholder="DL-0420110149646"
                value={licenseNumber}
                errorText={fieldErrors.licenseNumber}
                onChange={(e) => {
                  setLicenseNumber(e.target.value);
                  clearFieldError("licenseNumber");
                }}
              />

              <IconInputField
                id="dp-address"
                label="City / Service Address"
                icon="location_on"
                placeholder="Indiranagar, Bengaluru"
                value={serviceAddress}
                errorText={fieldErrors.serviceAddress}
                onChange={(e) => {
                  setServiceAddress(e.target.value);
                  clearFieldError("serviceAddress");
                }}
              />
            </div>

            <div className="flex flex-col gap-1 pt-2">
              <label
                htmlFor="dp-terms"
                className="inline-flex items-start gap-2.5 cursor-pointer select-none"
              >
                <input
                  id="dp-terms"
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => {
                    setAcceptTerms(e.target.checked);
                    clearFieldError("acceptTerms");
                  }}
                  className="mt-0.5 h-4 w-4 rounded-sm border-outline text-primary focus:ring-primary"
                />
                <span className="font-body text-body-md text-on-surface">
                  I agree to the Cooksy Delivery Partner Guidelines &amp; Privacy Policy.
                </span>
              </label>
              {fieldErrors.acceptTerms && (
                <span className="font-body text-body-sm text-error">{fieldErrors.acceptTerms}</span>
              )}
            </div>

            <AlertBanner type="error" message={error} />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-outline-variant">
              <p className="font-body text-body-md text-on-surface-muted">
                Already a partner?
                <Link
                  to="/delivery/login"
                  className="font-label text-label-lg text-primary hover:underline ml-1"
                >
                  Login
                </Link>
              </p>

              <Button
                type="submit"
                fullWidth={false}
                isLoading={loading}
                loadingText="Creating Partner Account..."
              >
                <MaterialIcon name="two_wheeler" />
                <span>Create Partner Account</span>
              </Button>
            </div>
          </article>
        </form>
      </main>
    </div>
  );
}
