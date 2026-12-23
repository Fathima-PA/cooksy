import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { PortalRoleSwitcher } from "../components/molecules/PortalRoleSwitcher";
import { SplitAuthTemplate } from "../components/templates/SplitAuthTemplate";
import { type AuthPortalRole, PORTAL_CONFIG } from "../config/portal-config";
import {
  type FieldErrors,
  hasErrors,
  isValidEmail,
  validateFullName,
  validatePasswordStrength,
  validatePhone,
} from "../utils/form-validators";

interface SignupPageProps {
  portalRole?: AuthPortalRole;
}

export function SignupPage({ portalRole = "CUSTOMER" }: SignupPageProps) {
  const navigate = useNavigate();
  const meta = PORTAL_CONFIG[portalRole];

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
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
    const phoneErr = validatePhone(phone, false);
    if (phoneErr) errors.phone = phoneErr;

    const pwErr = validatePasswordStrength(password);
    if (pwErr) errors.password = pwErr;

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your password.";
    } else if (confirmPassword !== password) {
      errors.confirmPassword = "Passwords do not match.";
    }
    if (!agreedTerms) {
      errors.terms = "You must agree to the Terms of Service and Privacy Policy.";
    }
    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const errors = validate();
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    const digitsOnlyPhone = phone.replace(/\D/g, "");
    setLoading(true);
    try {
      await identityApi.signup({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: digitsOnlyPhone || undefined,
        password,
        confirmPassword,
        role: portalRole,
      });
      navigate(`/verify-otp?email=${encodeURIComponent(email.trim())}&portal=${portalRole}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthTemplate
      headlineTop={meta.headlineTop}
      headlineMiddle={meta.headlineMiddle}
      headlineHighlight={meta.headlineHighlight}
      subtitle={meta.heroSubtitle}
      highlights={meta.highlights}
      cardMaxWidthClass="max-w-lg"
    >
      <PortalRoleSwitcher activeRole={portalRole} mode="signup" />

      <div className="flex flex-col gap-1 mb-5">
        <h2 className="font-headline text-headline-lg text-on-surface-card">{meta.signupTitle}</h2>
        <p className="font-body text-body-md text-on-surface-muted">{meta.signupSubtitle}</p>
      </div>

      <AlertBanner type="error" message={error} />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        <IconInputField
          id="fullname-input"
          label="Full Name"
          icon="person"
          placeholder="Enter your full name"
          autoComplete="name"
          value={fullName}
          errorText={fieldErrors.fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            clearFieldError("fullName");
          }}
        />

        <IconInputField
          id="reg-email-input"
          label="Email Address"
          icon="mail"
          type="email"
          placeholder="Enter your email address"
          autoComplete="email"
          value={email}
          errorText={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearFieldError("email");
          }}
        />

        <IconInputField
          id="phone-input"
          label="Phone Number (optional)"
          icon="phone"
          prefixText="+91"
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
          id="reg-password-input"
          label="Password"
          icon="lock"
          isPassword
          placeholder="Create a strong password"
          helperText="Use at least 8 characters with uppercase, lowercase, and numbers."
          value={password}
          errorText={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearFieldError("password");
          }}
        />

        <IconInputField
          id="confirm-password-input"
          label="Confirm Password"
          icon="lock"
          isPassword
          placeholder="Re-enter your password"
          value={confirmPassword}
          errorText={fieldErrors.confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            clearFieldError("confirmPassword");
          }}
        />

        <div className="flex flex-col gap-1 pt-1">
          <label
            htmlFor="terms-checkbox"
            className="inline-flex items-start gap-2.5 cursor-pointer select-none"
          >
            <input
              id="terms-checkbox"
              type="checkbox"
              checked={agreedTerms}
              onChange={(e) => {
                setAgreedTerms(e.target.checked);
                clearFieldError("terms");
              }}
              className="mt-0.5 h-4 w-4 rounded-sm border-outline text-primary focus:ring-2 focus:ring-primary/25"
            />
            <span className="font-body text-body-sm text-on-surface-muted leading-relaxed">
              I agree to the <span className="text-primary font-medium">Terms of Service</span> and{" "}
              <span className="text-primary font-medium">Privacy Policy</span>.
            </span>
          </label>
          {fieldErrors.terms && (
            <span className="font-body text-body-sm text-error">{fieldErrors.terms}</span>
          )}
        </div>

        <Button
          type="submit"
          isLoading={loading}
          loadingText="Creating Account..."
          className="mt-1"
        >
          Create {meta.label} Account
        </Button>
      </form>

      <p className="mt-5 text-center font-body text-body-md text-on-surface-muted">
        Already have an account?
        <Link
          to={meta.loginPath}
          className="font-label text-label-lg text-primary hover:text-primary-hover hover:underline ml-1"
        >
          Sign In
        </Link>
      </p>
    </SplitAuthTemplate>
  );
}
