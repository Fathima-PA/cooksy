interface CooksyLogoProps {
  tone?: "dark" | "light";
}

export function CooksyLogo({ tone = "dark" }: CooksyLogoProps) {
  const isLight = tone === "light";

  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-lg shadow-sm ${
          isLight ? "bg-surface-card text-primary" : "bg-primary text-on-primary"
        }`}
        aria-hidden="true"
      >
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <title>Cooksy logo</title>
          <path
            d="M12 3C7.5 3 4 6.5 4 11C4 15.5 7.5 19 12 19C16.5 19 20 15.5 20 11"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M15 4C17.5 4 20 6 20 9C17 9 15 7 15 4Z" fill="#8BBF79" />
          <circle cx="12" cy="11" r="2.5" fill="#F2A65A" />
        </svg>
      </div>
      <div className="flex flex-col gap-0.5">
        <span
          className={`font-headline text-headline-md tracking-tight leading-none ${
            isLight ? "text-on-primary" : "text-primary"
          }`}
        >
          Cooksy
        </span>
        <span
          className={`font-label text-label-sm ${
            isLight ? "text-primary-container" : "text-on-surface-muted"
          }`}
        >
          Fresh Groceries &amp; AI Kitchen
        </span>
      </div>
    </div>
  );
}
