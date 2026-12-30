import { z } from "zod";

export const upsertShopSchema = z.object({
  ownerName: z.string().trim().min(2, "Owner name is required").max(120),
  shopName: z.string().trim().min(2, "Shop name is required").max(150),
  category: z.string().trim().min(2, "Category is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9]{10,15}$/, "Phone must be 10 to 15 digits"),
  email: z.string().trim().email("Invalid shop email").toLowerCase(),
  description: z.string().trim().max(1000).optional(),
  state: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  address: z.string().trim().min(5, "Complete shop address is required").max(255),
  pincode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "PIN code must be 6 digits"),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  operatingHours: z.string().trim().min(3).max(120).default("08:00 AM - 09:00 PM"),
  deliveryAvailable: z.boolean().default(true),
  pickupAvailable: z.boolean().default(true),
  minOrderAmount: z.number().min(0).default(0),
  deliveryFee: z.number().min(0).default(0),
  logoUrl: z.string().trim().max(500).optional(),
  coverImageUrl: z.string().trim().max(500).optional(),
  licenseDocUrl: z.string().trim().max(500).optional(),
  idDocUrl: z.string().trim().max(500).optional(),
  storefrontImageUrl: z.string().trim().max(500).optional(),
});

export const updateShopSchema = z.object({
  shopName: z.string().trim().min(2).max(150).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9]{10,15}$/, "Phone must be 10 to 15 digits")
    .optional(),
  email: z.string().trim().email("Invalid shop email").toLowerCase().optional(),
  description: z.string().trim().max(1000).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  district: z.string().trim().min(2).max(100).optional(),
  address: z.string().trim().min(5).max(255).optional(),
  pincode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "PIN code must be 6 digits")
    .optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  operatingHours: z.string().trim().min(3).max(120).optional(),
  deliveryAvailable: z.boolean().optional(),
  pickupAvailable: z.boolean().optional(),
  minOrderAmount: z.number().min(0).optional(),
  deliveryFee: z.number().min(0).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  coverImageUrl: z.string().trim().max(500).optional(),
  storefrontImageUrl: z.string().trim().max(500).optional(),
  isOpen: z.boolean().optional(),
});

export const listPublicShopsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  category: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).max(100).optional(),
  onlyOpen: z.boolean().optional(),
  deliveryAvailable: z.boolean().optional(),
});

export const adminListShopsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  search: z.string().trim().min(1).max(100).optional(),
});

export const adminUpdateShopStatusSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID"),
  status: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().trim().max(500).optional(),
});

export type UpsertShopInput = z.infer<typeof upsertShopSchema>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
export type ListPublicShopsInput = z.infer<typeof listPublicShopsSchema>;
export type AdminListShopsInput = z.infer<typeof adminListShopsSchema>;
export type AdminUpdateShopStatusInput = z.infer<typeof adminUpdateShopStatusSchema>;
