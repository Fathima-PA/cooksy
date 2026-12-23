import { z } from "zod";

const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password cannot exceed 72 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

const sixDigitOtpSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6}$/, "OTP must be exactly 6 digits");

export const signupBodySchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(120, "Full name cannot exceed 120 characters")
      .regex(/^[A-Za-z]+(?: [A-Za-z]+)*$/, "Full name can only contain letters and spaces"),
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9]{10,15}$/, "Phone must be 10 to 15 digits")
      .optional(),
    password: strongPasswordSchema,
    confirmPassword: z.string(),
    role: z.enum(["CUSTOMER", "SHOPKEEPER", "DELIVERY_PARTNER"]).default("CUSTOMER"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginBodySchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
  expectedRole: z.enum(["CUSTOMER", "SHOPKEEPER", "DELIVERY_PARTNER"]).optional(),
});

export const verifyOtpBodySchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  otp: sixDigitOtpSchema,
  purpose: z.enum(["EMAIL_VERIFY", "FORGOT_PASSWORD"]).default("EMAIL_VERIFY"),
});

export const resendOtpBodySchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  purpose: z.enum(["EMAIL_VERIFY", "FORGOT_PASSWORD"]).default("EMAIL_VERIFY"),
});

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
});

export const resetPasswordBodySchema = z
  .object({
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    otp: sixDigitOtpSchema,
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignupInput = z.infer<typeof signupBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpBodySchema>;
export type ResendOtpInput = z.infer<typeof resendOtpBodySchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordBodySchema>;
