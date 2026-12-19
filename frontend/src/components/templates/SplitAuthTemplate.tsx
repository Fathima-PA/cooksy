import type { ReactNode } from "react";
import { SplitHeroSection } from "../organisms/SplitHeroSection";

interface SplitAuthTemplateProps {
  headlineTop: string;
  headlineMiddle?: string;
  headlineHighlight: string;
  subtitle: string;
  highlights: Array<{ icon: string; text: string; iconColorClass: string }>;
  solidGreenHero?: boolean;
  cardMaxWidthClass?: string;
  children: ReactNode;
}

export function SplitAuthTemplate({
  headlineTop,
  headlineMiddle,
  headlineHighlight,
  subtitle,
  highlights,
  solidGreenHero = false,
  cardMaxWidthClass = "max-w-md",
  children,
}: SplitAuthTemplateProps) {
  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-surface">
      <SplitHeroSection
        headlineTop={headlineTop}
        headlineMiddle={headlineMiddle}
        headlineHighlight={headlineHighlight}
        subtitle={subtitle}
        highlights={highlights}
        solidGreenHero={solidGreenHero}
      />
      <section className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-12 xl:p-16 bg-surface">
        <div
          className={`w-full ${cardMaxWidthClass} rounded-xl border border-outline-variant bg-surface-card p-8 sm:p-10 shadow-xl`}
        >
          {children}
        </div>
      </section>
    </main>
  );
}
