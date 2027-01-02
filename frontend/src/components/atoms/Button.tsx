import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  isLoading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  isLoading = false,
  loadingText = "Please wait...",
  fullWidth = true,
  type = "button",
  children,
  disabled,
  className = "",
  ...rest
}: ButtonProps) {
  const variantClasses =
    variant === "primary"
      ? "bg-primary px-6 py-3.5 text-on-primary shadow-sm hover:bg-primary-hover focus-visible:ring-primary active:bg-primary-hover disabled:bg-outline-variant disabled:text-on-surface-muted"
      : "border border-outline-variant bg-surface-card px-5 py-2.5 text-on-surface-card hover:bg-surface-subtle focus-visible:ring-primary disabled:opacity-60";

  const widthClass = fullWidth ? "w-full" : "w-auto";

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`${widthClass} whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-md font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card disabled:cursor-not-allowed ${variantClasses} ${className}`.trim()}
      {...rest}
    >
      {isLoading && (
        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="3"
          />
          <path
            className="opacity-90"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
          />
        </svg>
      )}
      {isLoading ? <span>{loadingText}</span> : children}
    </button>
  );
}
