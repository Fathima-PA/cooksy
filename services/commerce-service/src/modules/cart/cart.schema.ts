import { z } from "zod";

export const MAX_CART_ITEM_QUANTITY = 5;

export const variantRefSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
});

export const addToCartSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
  quantity: z
    .number()
    .int()
    .min(1, "Quantity must be at least 1")
    .max(MAX_CART_ITEM_QUANTITY, `Maximum ${MAX_CART_ITEM_QUANTITY} units allowed per item`),
});

export const updateCartItemSchema = z.object({
  productVariantId: z.string().uuid("Invalid product variant ID"),
  quantity: z
    .number()
    .int()
    .min(0, "Quantity cannot be negative")
    .max(MAX_CART_ITEM_QUANTITY, `Maximum ${MAX_CART_ITEM_QUANTITY} units allowed per item`),
});

export type VariantRefInput = z.infer<typeof variantRefSchema>;
export type AddToCartInput = z.infer<typeof addToCartSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
