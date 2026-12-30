import { z } from "zod";

export const upsertStockSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
  quantityOnHand: z.number().int().min(0, "Quantity cannot be negative"),
  reorderLevel: z.number().int().min(0).default(5),
  isAvailable: z.boolean().default(true),
  note: z.string().trim().max(255).optional(),
});

export const adjustStockSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
  changeQuantity: z
    .number()
    .int()
    .refine((val) => val !== 0, "Adjustment quantity cannot be zero"),
  reason: z.enum(["RESTOCK", "ADJUSTMENT"]).default("ADJUSTMENT"),
  note: z.string().trim().max(255).optional(),
});

export const getMovementsSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const reserveStockSchema = z.object({
  orderId: z.string().uuid("Invalid order ID"),
  items: z
    .array(
      z.object({
        productVariantId: z.string().uuid("Invalid product variant ID"),
        quantity: z.number().int().min(1, "Quantity must be at least 1"),
      }),
    )
    .min(1, "At least one item is required"),
});

export type UpsertStockInput = z.infer<typeof upsertStockSchema>;
export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type GetMovementsInput = z.infer<typeof getMovementsSchema>;
export type ReserveStockInput = z.infer<typeof reserveStockSchema>;
