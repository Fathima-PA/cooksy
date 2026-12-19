import { type ClipboardEvent, type KeyboardEvent, useRef } from "react";

const SLOT_KEYS = ["otp-0", "otp-1", "otp-2", "otp-3", "otp-4", "otp-5"] as const;

interface OtpDigitGroupProps {
  value: string;
  onChange: (nextOtp: string) => void;
}

export function OtpDigitGroup({ value, onChange }: OtpDigitGroupProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = SLOT_KEYS.map((_, idx) => value[idx] ?? "");

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "").slice(-1);
    const nextDigits = [...digits];
    nextDigits[index] = clean;
    onChange(nextDigits.join(""));

    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length > 0) {
      onChange(pasted);
      const focusIdx = Math.min(pasted.length, 5);
      inputRefs.current[focusIdx]?.focus();
    }
  };

  return (
    <fieldset className="flex flex-col gap-2 border-0 p-0 m-0">
      <legend className="sr-only">6-digit verification code</legend>
      <div className="grid grid-cols-6 gap-2 sm:gap-3">
        {SLOT_KEYS.map((slotKey, index) => (
          <input
            key={slotKey}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${index + 1} of 6`}
            value={digits[index]}
            onChange={(e) => updateDigit(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            className="h-12 sm:h-14 w-full rounded-md border border-outline-variant bg-surface-card text-center font-headline text-headline-md text-on-surface-card transition-colors duration-state-change focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        ))}
      </div>
    </fieldset>
  );
}
