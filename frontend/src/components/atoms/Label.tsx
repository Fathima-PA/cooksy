import type { LabelHTMLAttributes } from "react";

export function Label({
  htmlFor,
  children,
  className = "",
  ...rest
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label htmlFor={htmlFor} className={`label ${className}`.trim()} {...rest}>
      {children}
    </label>
  );
}
