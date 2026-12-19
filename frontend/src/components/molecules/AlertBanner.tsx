import { MaterialIcon } from "../atoms/MaterialIcon";

interface AlertBannerProps {
  type: "success" | "error";
  message: string;
}

export function AlertBanner({ type, message }: AlertBannerProps) {
  if (!message) return null;

  const isError = type === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-md border px-4 py-3 mb-5 ${
        isError
          ? "border-error/25 bg-error-container text-on-error-container"
          : "border-primary/25 bg-primary-container text-on-primary-container"
      }`}
    >
      <MaterialIcon
        name={isError ? "error" : "check_circle"}
        className={`text-title-md shrink-0 mt-0.5 ${isError ? "text-error" : "text-primary"}`}
      />
      <span className="font-body text-body-sm flex-1">{message}</span>
    </div>
  );
}
