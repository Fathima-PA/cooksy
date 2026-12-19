import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { OtpDigitGroup } from "../components/molecules/OtpDigitGroup";
import { OtpResendTimer } from "../components/molecules/OtpResendTimer";
import { PasswordStrengthCard } from "../components/molecules/PasswordStrengthCard";
import { CenteredAuthTemplate } from "../components/templates/CenteredAuthTemplate";
import {
  type FieldErrors,
  hasErrors,
  isValidEmail,
  validatePasswordStrength,
} from "../utils/form-validators";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const errors: FieldErrors = {};
    if (!email.trim()) {
      errors.email = "Email address is required.";
    } else if (!isValidEmail(email)) {
      errors.email = "Please enter a valid email address.";
    }
    if (otp.length !== 6) {
      errors.otp = "Please enter all 6 digits of your reset OTP.";
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) errors.newPassword = pwErr;

    if (!confirmPassword) {
      errors.confirmPassword = "Please confirm your new password.";
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setLoading(true);
    try {
      const msg = await identityApi.resetPassword({
        email: email.trim(),
        otp,
        newPassword,
        confirmPassword,
      });
      setMessage(`${msg} Redirecting to sign in...`);
      window.setTimeout(() => {
        navigate("/login", {
          state: { successMessage: "Password updated successfully! Please sign in." },
        });
      }, 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setMessage("");
    try {
      const msg = await identityApi.resendOtp({
        email: email.trim(),
        purpose: "FORGOT_PASSWORD",
      });
      setOtp("");
      clearFieldError("otp");
      setMessage(`${msg} Previous OTP is now invalid — check terminal for the new code.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resend OTP");
      throw err;
    }
  };

  return (
    <CenteredAuthTemplate>
      <div className="flex justify-center mb-5">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-container/50 border border-outline-variant"
          aria-hidden="true"
        >
          <svg
            className="h-10 w-10"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <title>Reset password lock</title>
            <rect x="11" y="21" width="26" height="20" rx="5" fill="#245C43" />
            <path
              d="M16 21V16C16 11.5817 19.5817 8 24 8C28.4183 8 32 11.5817 32 16V21"
              stroke="#245C43"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <circle cx="24" cy="30" r="3" fill="#F2A65A" />
            <path d="M24 33V36" stroke="#F2A65A" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="38" cy="11" r="4.5" fill="#8BBF79" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col items-center text-center gap-1.5 mb-6">
        <h1 className="font-headline text-headline-lg text-on-surface-card">Create New Password</h1>
        <p className="font-body text-body-md text-on-surface-muted text-pretty">
          Enter the 6-digit OTP and choose a strong new password to secure your Cooksy account.
        </p>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={message} />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <IconInputField
          id="reset-email"
          label="Email Address"
          icon="mail"
          type="email"
          value={email}
          errorText={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            clearFieldError("email");
          }}
        />

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface-card">Reset OTP Code</span>
          <OtpDigitGroup
            value={otp}
            onChange={(val) => {
              setOtp(val);
              clearFieldError("otp");
            }}
          />
          {fieldErrors.otp && (
            <span className="font-body text-body-sm text-error text-center">{fieldErrors.otp}</span>
          )}
        </div>

        <OtpResendTimer
          disabled={!email}
          initialActive={Boolean(initialEmail)}
          onResend={handleResend}
        />

        <IconInputField
          id="new-password-input"
          label="New Password"
          icon="lock"
          isPassword
          placeholder="Enter your new password"
          value={newPassword}
          errorText={fieldErrors.newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            clearFieldError("newPassword");
          }}
        />

        <PasswordStrengthCard password={newPassword} />

        <IconInputField
          id="confirm-new-password-input"
          label="Confirm New Password"
          icon="lock"
          isPassword
          placeholder="Re-enter your new password"
          value={confirmPassword}
          errorText={fieldErrors.confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            clearFieldError("confirmPassword");
          }}
        />

        <Button
          type="submit"
          isLoading={loading}
          loadingText="Updating Password..."
          className="mt-1"
        >
          Reset Password
        </Button>
      </form>

      <div className="mt-6 flex justify-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted hover:text-on-surface hover:underline"
        >
          <MaterialIcon name="arrow_back" className="text-body-lg" />
          <span>Back to Login</span>
        </Link>
      </div>
    </CenteredAuthTemplate>
  );
}
