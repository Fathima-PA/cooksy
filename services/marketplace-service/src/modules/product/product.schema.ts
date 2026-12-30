import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(100),
  description: z.string().trim().max(255).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  parentCategoryId: z.string().uuid("Invalid parent category ID").optional(),
});

export const variantInputSchema = z.object({
  sku: z.string().trim().min(2, "SKU is required").max(80),
  name: z.string().trim().min(1, "Variant label is required").max(100),
  unit: z.string().trim().min(1, "Unit is required").max(40),
  price: z.number().positive("Price must be greater than 0"),
  isActive: z.boolean().default(true),
});

export const createProductSchema = z.object({
  categoryId: z.string().uuid("Valid category is required"),
  name: z.string().trim().min(2, "Product name must be at least 2 characters").max(150),
  description: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
  variants: z
    .array(variantInputSchema)
    .min(1, "At least one product variant (SKU, unit, price) is required"),
});

export const updateProductSchema = z.object({
  id: z.string().uuid("Invalid product ID"),
  categoryId: z.string().uuid("Invalid category ID").optional(),
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(1500).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

export const addVariantSchema = variantInputSchema.extend({
  productId: z.string().uuid("Invalid product ID"),
});

export const updateVariantSchema = z.object({
  id: z.string().uuid("Invalid variant ID"),
  sku: z.string().trim().min(2).max(80).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  unit: z.string().trim().min(1).max(40).optional(),
  price: z.number().positive("Price must be greater than 0").optional(),
  isActive: z.boolean().optional(),
});

export const listShopProductsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().min(1).max(100).optional(),
});

export const searchProductsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().min(1).max(100).optional(),
  categoryId: z.string().uuid().optional(),
  shopId: z.string().uuid().optional(),
  minPrice: z.number().min(0).optional(),
  maxPrice: z.number().min(0).optional(),
  sortBy: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  onlyActive: z.boolean().default(true),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateVariantInput = z.infer<typeof variantInputSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type AddVariantInput = z.infer<typeof addVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
export type ListShopProductsInput = z.infer<typeof listShopProductsSchema>;
export type SearchProductsInput = z.infer<typeof searchProductsSchema>;
