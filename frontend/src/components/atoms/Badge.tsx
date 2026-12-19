import type { ReactNode } from "react";

interface BadgeProps {
  tone?: "primary" | "accent" | "subtle";
  children: ReactNode;
}

export function Badge({ tone = "subtle", children }: BadgeProps) {
  const toneClass =
    tone === "primary"
      ? "bg-primary-container text-on-primary-container"
      : tone === "accent"
        ? "bg-accent-container text-on-accent-container"
        : "bg-surface-subtle text-on-surface-muted border border-outline-variant";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-sm ${toneClass}`}
    >
      {children}
    </span>
  );
}
