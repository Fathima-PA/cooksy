import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { identityApi } from "../api/identity-api";
import { Badge } from "../components/atoms/Badge";
import { Button } from "../components/atoms/Button";
import { MaterialIcon } from "../components/atoms/MaterialIcon";
import { AlertBanner } from "../components/molecules/AlertBanner";
import { IconInputField } from "../components/molecules/IconInputField";
import { CenteredAuthTemplate } from "../components/templates/CenteredAuthTemplate";
import { type FieldErrors, hasErrors, validateLoginFields } from "../utils/form-validators";

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@cooksy.local");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");

    const errors = validateLoginFields(email, password);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setLoading(true);
    try {
      const result = await identityApi.adminLogin({ email: email.trim(), password });
      localStorage.setItem("cooksy_admin_token", result.accessToken);
      localStorage.setItem("cooksy_admin_email", result.admin.email || email.trim());
      navigate("/admin/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CenteredAuthTemplate>
      <div className="flex flex-col items-center text-center gap-2 mb-6">
        <Badge tone="primary">Keycloak OIDC</Badge>
        <h1 className="font-headline text-headline-lg text-on-surface-card">Admin Sign In</h1>
        <p className="font-body text-body-md text-on-surface-muted">
          Authenticate via Cooksy Keycloak IAM to manage platform users.
        </p>
      </div>

      <AlertBanner type="error" message={error} />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <IconInputField
          id="adminEmail"
          label="Admin Email"
          icon="admin_panel_settings"
          type="email"
          value={email}
          errorText={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
        />
        <IconInputField
          id="adminPassword"
          label="Password"
          icon="lock"
          isPassword
          placeholder="Enter admin password"
          value={password}
          errorText={fieldErrors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setFieldErrors((prev) => ({ ...prev, password: undefined }));
          }}
        />
        <Button type="submit" isLoading={loading} loadingText="Verifying with Keycloak...">
          Login via Keycloak
        </Button>
      </form>

      <div className="mt-6 flex justify-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-muted hover:text-on-surface hover:underline"
        >
          <MaterialIcon name="arrow_back" className="text-body-lg" />
          <span>Back to Customer Sign In</span>
        </Link>
      </div>
    </CenteredAuthTemplate>
  );
}
