import type { ReactNode } from "react";
import type { PublicUser } from "../../types/identity";
import { Navbar } from "../organisms/Navbar";

interface DashboardTemplateProps {
  title: string;
  subtitle?: string;
  user?: PublicUser | null;
  cartCount?: number;
  onSignOut?: () => void;
  children: ReactNode;
}

export function DashboardTemplate({
  title,
  subtitle,
  user,
  cartCount = 0,
  onSignOut,
  children,
}: DashboardTemplateProps) {
  return (
    <div className="min-h-screen bg-surface">
      <Navbar user={user} cartCount={cartCount} onSignOut={onSignOut} />
      <main className="max-w-7xl mx-auto p-6 sm:p-10">
        <section className="rounded-xl border border-outline-variant bg-surface-card p-6 sm:p-8 shadow-xl">
          <div className="mb-6">
            <h1 className="font-headline text-headline-lg text-on-surface-card">{title}</h1>
            {subtitle && (
              <p className="font-body text-body-md text-on-surface-muted mt-1">{subtitle}</p>
            )}
          </div>
          {children}
        </section>
      </main>
    </div>
  );
}
