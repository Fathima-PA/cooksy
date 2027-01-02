import { type ReactNode, createContext, useCallback, useContext, useState } from "react";
import { MaterialIcon } from "../components/atoms/MaterialIcon";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: number;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    iconWrap: string;
    iconName: string;
    title: string;
  }
> = {
  success: {
    container: "border-light-primary/30 bg-surface-card text-on-surface",
    iconWrap: "bg-light-secondary-container text-light-primary",
    iconName: "check_circle",
    title: "Success",
  },
  error: {
    container: "border-error/30 bg-surface-card text-on-surface",
    iconWrap: "bg-error-container text-error",
    iconName: "error",
    title: "Action Failed",
  },
  info: {
    container: "border-outline-variant bg-surface-card text-on-surface",
    iconWrap: "bg-accent-container text-on-accent-container",
    iconName: "notifications",
    title: "Notice",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = "success") => {
      if (!message.trim()) return;
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3500);
    },
    [dismissToast],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Floating Top-Right Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type];
          return (
            <output
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-xl transition-all duration-150 ${style.container}`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
              >
                <MaterialIcon name={style.iconName} className="h-4 w-4" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-label text-label-sm text-on-surface-muted">{style.title}</p>
                <p className="font-body text-body-md text-on-surface break-words">
                  {toast.message}
                </p>
              </div>

              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface transition-colors"
              >
                <MaterialIcon name="close" className="h-4 w-4" />
              </button>
            </output>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
