import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CooksyLogo } from "../atoms/CooksyLogo";

interface CenteredAuthTemplateProps {
  children: ReactNode;
}

export function CenteredAuthTemplate({ children }: CenteredAuthTemplateProps) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 sm:p-10 bg-surface">
      <div className="w-full max-w-md flex flex-col items-center gap-7">
        <header>
          <Link to="/login" className="no-underline">
            <CooksyLogo tone="dark" />
          </Link>
        </header>
        <section className="w-full rounded-xl border border-outline-variant bg-surface-card p-8 sm:p-10 shadow-xl">
          {children}
        </section>
      </div>
    </main>
  );
}
