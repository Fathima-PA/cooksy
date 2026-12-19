import type { ReactNode } from "react";
import { Navbar } from "../organisms/Navbar";

interface DashboardLayoutProps {
  title: string;
  children: ReactNode;
}

export function DashboardLayout({ title, children }: DashboardLayoutProps) {
  return (
    <div>
      <Navbar />
      <main className="dashboard-container">
        <h2>{title}</h2>
        {children}
      </main>
    </div>
  );
}
