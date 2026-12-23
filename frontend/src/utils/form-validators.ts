export type FieldErrors = Record<string, string | undefined>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FULL_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function validateFullName(fullName: string, label = "Full name"): string | undefined {
  const trimmed = fullName.trim();
  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (trimmed.length > 120) return `${label} cannot exceed 120 characters.`;
  if (!FULL_NAME_REGEX.test(trimmed)) {
    return `${label} can only contain letters and spaces.`;
  }
  return undefined;
}

export function validatePasswordStrength(password: string): string | undefined {
  if (!password) return "Password is required.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 72) return "Password cannot exceed 72 characters.";
  if (!/[A-Z]/.test(password)) return "Include at least one uppercase letter.";
  if (!/[a-z]/.test(password)) return "Include at least one lowercase letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  return undefined;
}

export function validatePhone(phone: string, required: boolean): string | undefined {
  const digits = phone.replace(/\D/g, "");
  if (!digits) {
    return required ? "Mobile number is required." : undefined;
  }
  if (digits.length < 10 || digits.length > 15) {
    return "Enter a valid 10 to 15 digit mobile number.";
  }
  return undefined;
}

export function validateLoginFields(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (!password) {
    errors.password = "Password is required.";
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.values(errors).some((msg) => Boolean(msg));
}
