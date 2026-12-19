import type { ReactNode } from "react";
import { Navbar } from "../organisms/Navbar";

interface AuthLayoutProps {
  title: string;
  children: ReactNode;
}

export function AuthLayout({ title, children }: AuthLayoutProps) {
  return (
    <div>
      <Navbar />
      <main className="auth-container">
        <h2>{title}</h2>
        {children}
      </main>
    </div>
  );
}
