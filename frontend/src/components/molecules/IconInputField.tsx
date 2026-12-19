import { type InputHTMLAttributes, useState } from "react";
import { MaterialIcon } from "../atoms/MaterialIcon";

interface IconInputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  icon: string;
  prefixText?: string;
  helperText?: string;
  errorText?: string;
  isPassword?: boolean;
}

export function IconInputField({
  id,
  label,
  icon,
  prefixText,
  helperText,
  errorText,
  isPassword = false,
  type = "text",
  className = "",
  ...rest
}: IconInputFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const inputType = isPassword ? (showPassword ? "text" : "password") : type;
  const paddingLeft = prefixText ? "pl-20" : "pl-11";
  const paddingRight = isPassword ? "pr-11" : "pr-4";

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex flex-col gap-1.5 group">
        <span className="font-label text-label-md text-on-surface-card">{label}</span>
        <div className="relative flex items-center">
          <MaterialIcon
            name={icon}
            className="pointer-events-none absolute left-3.5 z-10 text-on-surface-muted group-focus-within:text-primary transition-colors duration-state-change"
          />
          {prefixText && (
            <span className="pointer-events-none absolute left-10 z-10 border-r border-outline-variant pr-2.5 font-label text-label-md text-on-surface-card">
              {prefixText}
            </span>
          )}
          <input
            id={id}
            type={inputType}
            aria-invalid={Boolean(errorText)}
            className={`w-full rounded-md border bg-surface-card py-3 ${paddingLeft} ${paddingRight} font-body text-body-md text-on-surface-card placeholder:text-outline transition-colors duration-state-change focus:outline-none focus:ring-2 ${
              errorText
                ? "border-error focus:border-error focus:ring-error/20"
                : "border-outline-variant focus:border-primary focus:ring-primary/20"
            } ${className}`.trim()}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? `Hide ${label}` : `Show ${label}`}
              aria-pressed={showPassword}
              className="absolute right-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-sm text-on-surface-muted transition-colors hover:bg-surface-subtle hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <MaterialIcon
                name={showPassword ? "visibility_off" : "visibility"}
                className="text-title-md"
              />
            </button>
          )}
        </div>
      </label>
      {errorText && <span className="font-body text-body-sm text-error">{errorText}</span>}
      {!errorText && helperText && (
        <span className="font-body text-body-sm text-on-surface-muted">{helperText}</span>
      )}
    </div>
  );
}
