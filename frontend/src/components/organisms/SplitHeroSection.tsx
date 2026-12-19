import { CooksyLogo } from "../atoms/CooksyLogo";
import { MaterialIcon } from "../atoms/MaterialIcon";

interface HighlightItem {
  icon: string;
  text: string;
  iconColorClass: string;
}

interface SplitHeroSectionProps {
  headlineTop: string;
  headlineMiddle?: string;
  headlineHighlight: string;
  subtitle: string;
  highlights: HighlightItem[];
  solidGreenHero?: boolean;
}

const HERO_IMAGE_URL = "/images/hero-groceries.jpg";

export function SplitHeroSection({
  headlineTop,
  headlineMiddle,
  headlineHighlight,
  subtitle,
  highlights,
  solidGreenHero = false,
}: SplitHeroSectionProps) {
  return (
    <section
      aria-label="Cooksy platform overview"
      className={`relative overflow-hidden lg:col-span-6 min-h-[420px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-10 lg:p-12 xl:px-14 xl:py-12 text-on-primary ${
        solidGreenHero ? "bg-primary" : "bg-on-primary-container"
      }`}
    >
      {!solidGreenHero && (
        <>
          <img
            src={HERO_IMAGE_URL}
            referrerPolicy="no-referrer"
            alt="Fresh organic vegetables, fruits, and sourdough bread arranged on a warm oak kitchen counter"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-b from-on-primary-container/55 via-on-primary-container/35 to-on-primary-container/75"
            aria-hidden="true"
          />
        </>
      )}

      <div className="relative z-10 flex flex-col justify-between gap-10 w-full flex-1">
        <header>
          <CooksyLogo tone="light" />
        </header>

        <div className="flex flex-col gap-6 my-auto py-4">
          <h1 className="font-display text-display-xl-mobile xl:text-display-xl text-on-primary">
            {headlineTop}
            {headlineMiddle && (
              <>
                <br />
                {headlineMiddle}
              </>
            )}
            <br />
            <span className="text-secondary-container">{headlineHighlight}</span>
          </h1>
          <p className="font-body text-body-lg text-on-primary max-w-md text-pretty">{subtitle}</p>
        </div>

        <ul
          className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5 pt-4 border-t border-on-primary/15"
          aria-label="Cooksy key features"
        >
          {highlights.map((item) => (
            <li key={item.text} className="flex items-center gap-3.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-hover border border-on-primary/15 ${item.iconColorClass}`}
              >
                <MaterialIcon name={item.icon} className="text-title-md" />
              </div>
              <span className="font-body text-body-md text-on-primary">{item.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
