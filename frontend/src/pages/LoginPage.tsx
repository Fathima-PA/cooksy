import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { SplitAuthTemplate } from "../components/templates/SplitAuthTemplate";

const LOGIN_HIGHLIGHTS = [
  {
    icon: "storefront",
    text: "Fresh groceries from nearby shops.",
    iconColorClass: "text-on-primary",
  },
  { icon: "auto_awesome", text: "Discover recipes with AI.", iconColorClass: "text-secondary" },
  { icon: "groups", text: "Connect with food lovers.", iconColorClass: "text-accent" },
];

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const location = useLocation();
  const routeState = location.state as { successMessage?: string } | null;
  const [message, setMessage] = useState(routeState?.successMessage ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await identityApi.login({ email, password });
      localStorage.setItem("cooksy_access_token", data.accessToken);
      localStorage.setItem("cooksy_user", JSON.stringify(data.user));
      navigate("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Invalid email or password. Please check your credentials and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SplitAuthTemplate
      headlineTop="Fresh Ingredients."
      headlineMiddle="Better Meals."
      headlineHighlight="Happier You."
      subtitle="Your everyday destination for fresh groceries, AI-powered recipes and a community that loves food."
      highlights={LOGIN_HIGHLIGHTS}
    >
      <div className="flex flex-col gap-1.5 mb-7">
        <h2 className="font-headline text-headline-lg text-on-surface-card">Welcome Back!</h2>
        <p className="font-body text-body-md text-on-surface-muted">
          Sign in to continue your Cooksy journey.
        </p>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={message} />

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <IconInputField
          id="email-input"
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
          id="password-input"
          label="Password"
          icon="lock"
          isPassword
          placeholder="Enter your password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <div className="flex items-center justify-between gap-4 pt-0.5">
          <label
            htmlFor="remember-me"
            className="inline-flex items-center gap-2.5 cursor-pointer select-none"
          >
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded-sm border-outline text-primary focus:ring-2 focus:ring-primary/25"
            />
            <span className="font-body text-body-md text-on-surface-card">Remember Me</span>
          </label>

          <Link
            to="/forgot-password"
            className="font-label text-label-md text-primary hover:text-primary-hover hover:underline"
          >
            Forgot Password?
          </Link>
        </div>

        <Button type="submit" isLoading={loading} loadingText="Signing in...">
          Sign In
        </Button>
      </form>

      <div className="relative flex items-center my-6">
        <div className="flex-grow border-t border-outline-variant" />
        <span className="mx-4 shrink-0 font-label text-label-sm text-on-surface-muted tracking-wider">
          OR CONTINUE WITH
        </span>
        <div className="flex-grow border-t border-outline-variant" />
      </div>

      <Button
        variant="secondary"
        type="button"
        onClick={() => setError("Google OAuth coming soon")}
      >
        <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>Continue with Google</span>
      </Button>

      <p className="mt-7 text-center font-body text-body-md text-on-surface-muted">
        Don&apos;t have an account?
        <Link
          to="/signup"
          className="font-label text-label-lg text-primary hover:text-primary-hover hover:underline ml-1"
        >
          Create Account
        </Link>
      </p>

      <p className="mt-3 text-center font-body text-body-sm text-on-surface-muted">
        Platform administrator?{" "}
        <Link to="/admin/login" className="font-label text-primary hover:underline">
          Admin Sign In (Keycloak)
        </Link>
      </p>
    </SplitAuthTemplate>
  );
}
