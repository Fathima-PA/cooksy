import { z } from "zod";

export const adminLoginBodySchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  role: z.enum(["CUSTOMER", "SHOPKEEPER", "DELIVERY_PARTNER", "ADMIN"]).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  isEmailVerified: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  isActive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type AdminLoginInput = z.infer<typeof adminLoginBodySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
