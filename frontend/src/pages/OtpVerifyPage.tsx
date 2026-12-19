import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { OtpDigitGroup } from "../components/molecules/OtpDigitGroup";
import { OtpResendTimer } from "../components/molecules/OtpResendTimer";
import { CenteredAuthTemplate } from "../components/templates/CenteredAuthTemplate";
import { type AuthPortalRole, PORTAL_CONFIG } from "../config/portal-config";
import { type FieldErrors, hasErrors, isValidEmail } from "../utils/form-validators";

export function OtpVerifyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const portalParam = searchParams.get("portal") as AuthPortalRole | null;
  const loginTarget =
    portalParam && portalParam in PORTAL_CONFIG ? PORTAL_CONFIG[portalParam].loginPath : "/login";

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVerify = async (event: FormEvent) => {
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
      errors.otp = "Please enter all 6 digits of your verification code.";
    }
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setLoading(true);
    try {
      const msg = await identityApi.verifyOtp({
        email: email.trim(),
        otp,
        purpose: "EMAIL_VERIFY",
      });
      setMessage(`${msg} Redirecting to sign in...`);
      window.setTimeout(() => {
        navigate(loginTarget, {
          state: { successMessage: "Email verified successfully! Please sign in." },
        });
      }, 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setMessage("");
    if (!isValidEmail(email)) {
      setFieldErrors((prev) => ({ ...prev, email: "Enter a valid email address first." }));
      return;
    }
    try {
      const msg = await identityApi.resendOtp({ email: email.trim(), purpose: "EMAIL_VERIFY" });
      setOtp("");
      setFieldErrors((prev) => ({ ...prev, otp: undefined }));
      setMessage(`${msg} Previous OTP is now invalid — check terminal for the new code.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resend OTP");
      throw err;
    }
  };

  return (
    <CenteredAuthTemplate>
      <div className="flex justify-center mb-6">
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
            <title>Account verification shield</title>
            <path
              d="M24 6L38 11.5V22.5C38 31.2 31.9 38.9 24 41.5C16.1 38.9 10 31.2 10 22.5V11.5L24 6Z"
              fill="#245C43"
            />
            <path
              d="M19 24L22.5 27.5L29.5 20.5"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="38" cy="12" r="4.5" fill="#F2A65A" />
            <circle cx="11" cy="34" r="3" fill="#8BBF79" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col items-center text-center gap-2 mb-7">
        <h1 className="font-headline text-headline-lg text-on-surface-card">Verify Your Account</h1>
        <p className="font-body text-body-md text-on-surface-muted text-pretty">
          We&apos;ve sent a 6-digit verification code to your email (check backend terminal in dev).
        </p>
        {email && (
          <div className="mt-1 inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-subtle px-3.5 py-1">
            <MaterialIcon name="mail" className="text-primary text-body-lg" />
            <span className="font-label text-label-md text-on-surface-card">{email}</span>
          </div>
        )}
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={message} />

      <form onSubmit={handleVerify} noValidate className="flex flex-col gap-6">
        {!initialEmail && (
          <IconInputField
            id="verify-email"
            label="Email Address"
            icon="mail"
            type="email"
            placeholder="Enter your registered email"
            value={email}
            errorText={fieldErrors.email}
            onChange={(e) => {
              setEmail(e.target.value);
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
          />
        )}

        <div className="flex flex-col gap-1.5">
          <OtpDigitGroup
            value={otp}
            onChange={(val) => {
              setOtp(val);
              setFieldErrors((prev) => ({ ...prev, otp: undefined }));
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

        <Button type="submit" isLoading={loading} loadingText="Verifying...">
          Verify Account
        </Button>
      </form>

      <div className="mt-6 flex justify-center">
        <Link
          to={loginTarget}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted hover:text-on-surface hover:underline"
        >
          <MaterialIcon name="arrow_back" className="text-body-lg" />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </CenteredAuthTemplate>
  );
}
