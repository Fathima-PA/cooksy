import type { Category, Product, ProductVariant, Shop } from "@prisma/client";
import type {
  AddVariantInput,
  CreateCategoryInput,
  CreateProductInput,
  ListShopProductsInput,
  SearchProductsInput,
  UpdateProductInput,
  UpdateVariantInput,
} from "./product.schema";

export interface ProductWithRelations extends Product {
  shop: Pick<Shop, "id" | "shopName" | "status" | "isOpen">;
  category: Pick<Category, "id" | "name" | "slug">;
  variants: ProductVariant[];
}

export interface VariantWithProductAndShop extends ProductVariant {
  product: Product & {
    shop: Pick<Shop, "id" | "shopName" | "status" | "isOpen" | "deliveryFee" | "minOrderAmount">;
  };
}

export interface PaginatedProductsResult {
  items: ProductWithRelations[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IProductRepository {
  listCategories(): Promise<Category[]>;
  findCategoryById(id: string): Promise<Category | null>;
  findCategoryBySlug(slug: string): Promise<Category | null>;
  createCategory(data: CreateCategoryInput & { slug: string }): Promise<Category>;

  findProductById(id: string): Promise<ProductWithRelations | null>;
  createProduct(shopId: string, data: CreateProductInput): Promise<ProductWithRelations>;
  updateProduct(
    productId: string,
    data: Omit<UpdateProductInput, "id">,
  ): Promise<ProductWithRelations>;
  deleteProduct(productId: string): Promise<void>;
  findProductsByShop(
    shopId: string,
    query: ListShopProductsInput,
  ): Promise<PaginatedProductsResult>;
  searchProducts(query: SearchProductsInput): Promise<PaginatedProductsResult>;

  findVariantById(variantId: string): Promise<VariantWithProductAndShop | null>;
  findVariantBySku(sku: string): Promise<ProductVariant | null>;
  addVariant(data: AddVariantInput): Promise<ProductVariant>;
  updateVariant(variantId: string, data: Omit<UpdateVariantInput, "id">): Promise<ProductVariant>;
  deleteVariant(variantId: string): Promise<void>;
  countProductVariants(productId: string): Promise<number>;
}
