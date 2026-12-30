import type { Category, ProductVariant } from "@prisma/client";
import type { ILogger } from "../../config/logger";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../errors/app-error";
import type { ShopService } from "../shop/shop.service";
import type { IProductSearchService } from "./product-search.service";
import type {
  IProductRepository,
  PaginatedProductsResult,
  ProductWithRelations,
  VariantWithProductAndShop,
} from "./product.repository.interface";
import type {
  AddVariantInput,
  CreateCategoryInput,
  CreateProductInput,
  ListShopProductsInput,
  SearchProductsInput,
  UpdateProductInput,
  UpdateVariantInput,
} from "./product.schema";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export class ProductService {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly searchService: IProductSearchService,
    private readonly shopService: ShopService,
    private readonly logger: ILogger,
  ) {}

  public async listCategories(): Promise<Category[]> {
    return this.productRepository.listCategories();
  }

  public async createCategory(input: CreateCategoryInput, adminEmail: string): Promise<Category> {
    const slug = toSlug(input.name);
    if (!slug) {
      throw new BadRequestError("Category name must contain letters or numbers");
    }

    const existing = await this.productRepository.findCategoryBySlug(slug);
    if (existing) {
      throw new ConflictError("A category with this name already exists");
    }

    if (input.parentCategoryId) {
      const parent = await this.productRepository.findCategoryById(input.parentCategoryId);
      if (!parent) {
        throw new NotFoundError("Parent category not found");
      }
    }

    const created = await this.productRepository.createCategory({ ...input, slug });
    this.logger.info("Category created", { categoryId: created.id, slug, adminEmail });
    return created;
  }

  public async createProduct(
    ownerUserId: string,
    input: CreateProductInput,
  ): Promise<ProductWithRelations> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);

    const category = await this.productRepository.findCategoryById(input.categoryId);
    if (!category) {
      throw new NotFoundError("Category not found");
    }

    const seenSkus = new Set<string>();
    for (const variant of input.variants) {
      const normalizedSku = variant.sku.toUpperCase();
      if (seenSkus.has(normalizedSku)) {
        throw new BadRequestError(`Duplicate SKU in request: ${variant.sku}`);
      }
      seenSkus.add(normalizedSku);

      const existingVariant = await this.productRepository.findVariantBySku(variant.sku);
      if (existingVariant) {
        throw new ConflictError(`SKU "${variant.sku}" is already in use`);
      }
    }

    const product = await this.productRepository.createProduct(shop.id, input);
    this.logger.info("Product created", {
      productId: product.id,
      shopId: shop.id,
      variantCount: product.variants.length,
    });
    return product;
  }

  public async listMyProducts(
    ownerUserId: string,
    query: ListShopProductsInput,
  ): Promise<PaginatedProductsResult> {
    const shop = await this.shopService.getMyShop(ownerUserId);
    return this.productRepository.findProductsByShop(shop.id, query);
  }

  public async getProductById(productId: string): Promise<ProductWithRelations> {
    const product = await this.productRepository.findProductById(productId);
    if (!product) {
      throw new NotFoundError("Product not found");
    }
    return product;
  }

  public async updateProduct(
    ownerUserId: string,
    input: UpdateProductInput,
  ): Promise<ProductWithRelations> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);
    const existing = await this.getProductById(input.id);

    if (existing.shopId !== shop.id) {
      throw new ForbiddenError("You can only modify products belonging to your own shop");
    }

    if (input.categoryId) {
      const category = await this.productRepository.findCategoryById(input.categoryId);
      if (!category) {
        throw new NotFoundError("Category not found");
      }
    }

    const { id: _id, ...updateData } = input;
    const updated = await this.productRepository.updateProduct(existing.id, updateData);
    this.logger.info("Product updated", { productId: updated.id, shopId: shop.id });
    return updated;
  }

  public async deleteProduct(ownerUserId: string, productId: string): Promise<void> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);
    const existing = await this.getProductById(productId);

    if (existing.shopId !== shop.id) {
      throw new ForbiddenError("You can only delete products belonging to your own shop");
    }

    await this.productRepository.deleteProduct(existing.id);
    this.logger.info("Product deleted", { productId: existing.id, shopId: shop.id });
  }

  public async addVariant(ownerUserId: string, input: AddVariantInput): Promise<ProductVariant> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);
    const product = await this.getProductById(input.productId);

    if (product.shopId !== shop.id) {
      throw new ForbiddenError("You can only add variants to your own products");
    }

    const existingSku = await this.productRepository.findVariantBySku(input.sku);
    if (existingSku) {
      throw new ConflictError(`SKU "${input.sku}" is already in use`);
    }

    const variant = await this.productRepository.addVariant(input);
    this.logger.info("Product variant added", { variantId: variant.id, productId: product.id });
    return variant;
  }

  public async updateVariant(
    ownerUserId: string,
    input: UpdateVariantInput,
  ): Promise<ProductVariant> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);
    const existing = await this.productRepository.findVariantById(input.id);

    if (!existing) {
      throw new NotFoundError("Product variant not found");
    }
    if (existing.product.shopId !== shop.id) {
      throw new ForbiddenError("You can only modify variants belonging to your own shop");
    }

    if (input.sku && input.sku !== existing.sku) {
      const skuConflict = await this.productRepository.findVariantBySku(input.sku);
      if (skuConflict) {
        throw new ConflictError(`SKU "${input.sku}" is already in use`);
      }
    }

    const { id: _id, ...updateData } = input;
    return this.productRepository.updateVariant(existing.id, updateData);
  }

  public async deleteVariant(ownerUserId: string, variantId: string): Promise<void> {
    const shop = await this.shopService.requireApprovedShopForOwner(ownerUserId);
    const existing = await this.productRepository.findVariantById(variantId);

    if (!existing) {
      throw new NotFoundError("Product variant not found");
    }
    if (existing.product.shopId !== shop.id) {
      throw new ForbiddenError("You can only delete variants belonging to your own shop");
    }

    const count = await this.productRepository.countProductVariants(existing.productId);
    if (count <= 1) {
      throw new BadRequestError(
        "A product must keep at least one variant. Delete the product instead.",
      );
    }

    await this.productRepository.deleteVariant(existing.id);
    this.logger.info("Product variant deleted", { variantId: existing.id });
  }

  public async getVariantById(variantId: string): Promise<VariantWithProductAndShop> {
    const variant = await this.productRepository.findVariantById(variantId);
    if (!variant) {
      throw new NotFoundError("Product variant not found");
    }
    return variant;
  }

  public async searchProducts(query: SearchProductsInput): Promise<PaginatedProductsResult> {
    return this.searchService.searchProducts(query);
  }
}
