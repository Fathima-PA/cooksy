import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Button } from "../components/atoms/Button";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { PortalRoleSwitcher } from "../components/molecules/PortalRoleSwitcher";
import { SplitAuthTemplate } from "../components/templates/SplitAuthTemplate";
import { type AuthPortalRole, PORTAL_CONFIG } from "../config/portal-config";
import { type FieldErrors, hasErrors, validateLoginFields } from "../utils/form-validators";

interface LoginPageProps {
  portalRole?: AuthPortalRole;
}

export function LoginPage({ portalRole = "CUSTOMER" }: LoginPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const meta = PORTAL_CONFIG[portalRole];
  const routeState = location.state as { successMessage?: string } | null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [message] = useState(routeState?.successMessage ?? "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const errors = validateLoginFields(email, password);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setLoading(true);
    try {
      const data = await identityApi.login({
        email,
        password,
        expectedRole: portalRole,
      });
      localStorage.setItem("cooksy_access_token", data.accessToken);
      localStorage.setItem("cooksy_user", JSON.stringify(data.user));
      navigate(data.user.role === "SHOPKEEPER" ? "/shopkeeper/dashboard" : "/dashboard");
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
      headlineTop={meta.headlineTop}
      headlineMiddle={meta.headlineMiddle}
      headlineHighlight={meta.headlineHighlight}
      subtitle={meta.heroSubtitle}
      highlights={meta.highlights}
      solidGreenHero={meta.solidGreenHero}
    >
      <PortalRoleSwitcher activeRole={portalRole} mode="login" />

      <div className="flex flex-col gap-1.5 mb-6">
        <h2 className="font-headline text-headline-lg text-on-surface-card">{meta.loginTitle}</h2>
        <p className="font-body text-body-md text-on-surface-muted">{meta.loginSubtitle}</p>
      </div>

      <AlertBanner type="error" message={error} />
      <AlertBanner type="success" message={message} />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <IconInputField
          id="email-input"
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
          id="password-input"
          label="Password"
          icon="lock"
          isPassword
          placeholder="Enter your password"
          autoComplete="current-password"
          value={password}
          errorText={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearFieldError("password");
          }}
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
          Sign In as {meta.label}
        </Button>
      </form>

      {portalRole === "CUSTOMER" && (
        <>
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
            className="py-3 gap-3 border-outline-variant hover:border-primary/40 hover:bg-surface-subtle shadow-sm"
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
        </>
      )}

      <p className="mt-7 text-center font-body text-body-md text-on-surface-muted">
        Don&apos;t have a {meta.label.toLowerCase()} account?
        <Link
          to={meta.signupPath}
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
