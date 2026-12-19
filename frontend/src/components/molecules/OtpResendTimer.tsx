import { useEffect, useState } from "react";

interface OtpResendTimerProps {
  disabled?: boolean;
  initialActive?: boolean;
  cooldownSeconds?: number;
  onResend: () => Promise<void>;
}

export function OtpResendTimer({
  disabled = false,
  initialActive = true,
  cooldownSeconds = 62,
  onResend,
}: OtpResendTimerProps) {
  const [endsAt, setEndsAt] = useState<number | null>(() =>
    initialActive ? Date.now() + cooldownSeconds * 1000 : null,
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    initialActive ? cooldownSeconds : 0,
  );
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!endsAt) {
      setSecondsLeft(0);
      return;
    }

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setEndsAt(null);
      }
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 500);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  const handleClick = async () => {
    setSending(true);
    try {
      await onResend();
      setEndsAt(Date.now() + cooldownSeconds * 1000);
      setSecondsLeft(cooldownSeconds);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex items-center justify-center gap-1.5 text-center font-body text-body-md text-on-surface-muted">
      <span>Didn&apos;t receive the code?</span>
      <button
        type="button"
        disabled={disabled || sending || secondsLeft > 0}
        onClick={() => void handleClick()}
        className="font-label text-label-lg text-primary hover:underline disabled:text-on-surface-muted disabled:no-underline disabled:cursor-not-allowed"
      >
        {sending ? "Sending..." : secondsLeft > 0 ? `Resend in ${secondsLeft}s` : "Resend OTP"}
      </button>
    </div>
  );
}
