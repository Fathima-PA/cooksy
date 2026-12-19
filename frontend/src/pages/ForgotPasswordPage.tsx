import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { SplitAuthTemplate } from "../components/templates/SplitAuthTemplate";
import { isValidEmail } from "../utils/form-validators";

const RECOVERY_HIGHLIGHTS = [
  { icon: "eco", text: "Farm-fresh produce & pantry staples", iconColorClass: "text-on-primary" },
  {
    icon: "restaurant_menu",
    text: "Saved AI recipes & meal plans",
    iconColorClass: "text-secondary",
  },
  {
    icon: "verified_user",
    text: "Fast, encrypted account recovery",
    iconColorClass: "text-accent",
  },
];

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setEmailError("Email address is required.");
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    try {
      const msg = await identityApi.forgotPassword({ email: email.trim() });
      setMessage(msg);
      window.setTimeout(() => {
        navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`);
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthTemplate
      headlineTop="Don't Worry,"
      headlineHighlight="We've Got You!"
      subtitle="Your Cooksy account is important to us. Let's help you get back to discovering fresh groceries and delicious recipes."
      highlights={RECOVERY_HIGHLIGHTS}
    >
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
            <title>Password recovery lock</title>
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

      <div className="flex flex-col gap-2 text-center mb-7">
        <h2 className="font-headline text-headline-lg text-on-surface-card">
          Forgot Your Password?
        </h2>
        <p className="font-body text-body-md text-on-surface-muted text-pretty">
          Enter your registered email address. We&apos;ll send you a verification code to reset your
          password.
        </p>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={message} />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <IconInputField
          id="recovery-email-input"
          label="Email Address"
          icon="mail"
          type="email"
          placeholder="Enter your registered email address"
          autoComplete="email"
          value={email}
          errorText={emailError}
          onChange={(e) => {
            setEmail(e.target.value);
            setEmailError(undefined);
          }}
        />

        <Button type="submit" isLoading={loading} loadingText="Sending Code...">
          Send Verification Code
        </Button>
      </form>

      <div className="mt-7 flex justify-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 font-label text-label-lg text-primary hover:text-primary-hover hover:underline"
        >
          <MaterialIcon name="arrow_back" className="text-title-md" />
          <span>Back to Login</span>
        </Link>
      </div>
    </SplitAuthTemplate>
  );
}
