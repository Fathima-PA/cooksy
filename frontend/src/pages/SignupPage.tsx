import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { SplitAuthTemplate } from "../components/templates/SplitAuthTemplate";
import type { UserRole } from "../types/identity";

const SIGNUP_HIGHLIGHTS = [
  {
    icon: "storefront",
    text: "Fresh groceries from nearby shops.",
    iconColorClass: "text-on-primary",
  },
  { icon: "auto_awesome", text: "Discover recipes with AI.", iconColorClass: "text-secondary" },
  { icon: "groups", text: "Connect with food lovers.", iconColorClass: "text-accent" },
];

export function SignupPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Exclude<UserRole, "ADMIN">>("CUSTOMER");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await identityApi.signup({
        fullName,
        email,
        phone: phone.trim() || undefined,
        password,
        confirmPassword,
        role,
      });
      navigate(`/verify-otp?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthTemplate
      headlineTop="Fresh Ingredients."
      headlineMiddle="Better Meals."
      headlineHighlight="Happier You."
      subtitle="Join Cooksy to shop fresh neighborhood groceries, discover AI recipes, and share what you cook."
      highlights={SIGNUP_HIGHLIGHTS}
      cardMaxWidthClass="max-w-lg"
    >
      <div className="flex flex-col gap-1 mb-5">
        <h2 className="font-headline text-headline-lg text-on-surface-card">Create Your Account</h2>
        <p className="font-body text-body-md text-on-surface-muted">
          Join Cooksy and make every meal special.
        </p>
      </div>

      <AlertBanner type="error" message={error} />

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <IconInputField
          id="fullname-input"
          label="Full Name"
          icon="person"
          placeholder="Enter your full name"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />

        <IconInputField
          id="reg-email-input"
          label="Email Address"
          icon="mail"
          type="email"
          placeholder="Enter your email address"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <IconInputField
          id="phone-input"
          label="Phone Number"
          icon="phone"
          prefixText="+91"
          type="tel"
          placeholder="Enter your mobile number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="role-select" className="font-label text-label-md text-on-surface-card">
            Account Type
          </label>
          <div className="relative flex items-center">
            <MaterialIcon
              name="badge"
              className="pointer-events-none absolute left-3.5 text-on-surface-muted text-title-md"
            />
            <select
              id="role-select"
              value={role}
              onChange={(e) => setRole(e.target.value as Exclude<UserRole, "ADMIN">)}
              className="w-full rounded-md border border-outline-variant bg-surface-card py-3 pl-11 pr-4 font-body text-body-md text-on-surface-card focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="CUSTOMER">Customer</option>
              <option value="SHOPKEEPER">Shopkeeper</option>
              <option value="DELIVERY_PARTNER">Delivery Partner</option>
            </select>
          </div>
        </div>

        <IconInputField
          id="reg-password-input"
          label="Password"
          icon="lock"
          isPassword
          placeholder="Create a strong password"
          helperText="Use at least 8 characters with uppercase, lowercase, and numbers."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <IconInputField
          id="confirm-password-input"
          label="Confirm Password"
          icon="lock"
          isPassword
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <label
          htmlFor="terms-checkbox"
          className="inline-flex items-start gap-2.5 cursor-pointer select-none pt-1"
        >
          <input
            id="terms-checkbox"
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded-sm border-outline text-primary focus:ring-2 focus:ring-primary/25"
          />
          <span className="font-body text-body-sm text-on-surface-muted leading-relaxed">
            I agree to the <span className="text-primary font-medium">Terms of Service</span> and{" "}
            <span className="text-primary font-medium">Privacy Policy</span>.
          </span>
        </label>

        <Button
          type="submit"
          disabled={!agreedTerms}
          isLoading={loading}
          loadingText="Creating Account..."
          className="mt-1"
        >
          Create Account
        </Button>
      </form>

      <p className="mt-5 text-center font-body text-body-md text-on-surface-muted">
        Already have an account?
        <Link
          to="/login"
          className="font-label text-label-lg text-primary hover:text-primary-hover hover:underline ml-1"
        >
          Sign In
        </Link>
      </p>
    </SplitAuthTemplate>
  );
}
