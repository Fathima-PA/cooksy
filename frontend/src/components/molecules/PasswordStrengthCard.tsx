import { MaterialIcon } from "../atoms/MaterialIcon";

interface PasswordStrengthCardProps {
  password: string;
}

export function PasswordStrengthCard({ password }: PasswordStrengthCardProps) {
  const checks = [
    { id: "len", label: "At least 8 characters.", passed: password.length >= 8 },
    { id: "upper", label: "At least one uppercase letter.", passed: /[A-Z]/.test(password) },
    { id: "lower", label: "At least one lowercase letter.", passed: /[a-z]/.test(password) },
    { id: "num", label: "At least one number.", passed: /[0-9]/.test(password) },
  ];

  const score = checks.filter((c) => c.passed).length;
  const label =
    password.length === 0 ? "Not entered" : score <= 1 ? "Weak" : score <= 3 ? "Medium" : "Strong";

  return (
    <div className="flex flex-col gap-3 rounded-md border border-outline-variant bg-surface-subtle p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-sm text-on-surface-muted">Password strength</span>
        <span
          className={`font-label text-label-sm ${
            score === 4
              ? "text-primary"
              : score >= 2
                ? "text-on-accent-container"
                : "text-on-surface-muted"
          }`}
        >
          {label}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {checks.map((item, idx) => (
          <div
            key={item.id}
            className={`h-1.5 rounded-full transition-colors duration-state-change ${
              idx < score
                ? score === 4
                  ? "bg-primary"
                  : score >= 2
                    ? "bg-accent"
                    : "bg-error"
                : "bg-outline-variant"
            }`}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-1.5 pt-0.5" aria-label="Password requirements">
        {checks.map((item) => (
          <li
            key={item.id}
            className={`flex items-center gap-2 ${
              item.passed ? "text-primary" : "text-on-surface-muted"
            }`}
          >
            <MaterialIcon
              name={item.passed ? "check_circle" : "radio_button_unchecked"}
              className="text-body-lg"
            />
            <span className="font-body text-body-sm">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
