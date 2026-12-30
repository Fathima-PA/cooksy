import {
  type Category,
  type Prisma,
  type PrismaClient,
  type ProductVariant,
  ShopStatus,
} from "@prisma/client";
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

const PRODUCT_INCLUDE = {
  shop: { select: { id: true, shopName: true, status: true, isOpen: true } },
  category: { select: { id: true, name: true, slug: true } },
  variants: { orderBy: { price: "asc" as const } },
} as const;

export class PrismaProductRepository implements IProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async listCategories(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: "asc" } });
  }

  public async findCategoryById(id: string): Promise<Category | null> {
    return this.prisma.category.findUnique({ where: { id } });
  }

  public async findCategoryBySlug(slug: string): Promise<Category | null> {
    return this.prisma.category.findUnique({ where: { slug } });
  }

  public async createCategory(data: CreateCategoryInput & { slug: string }): Promise<Category> {
    return this.prisma.category.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        imageUrl: data.imageUrl,
        parentCategoryId: data.parentCategoryId,
      },
    });
  }

  public async findProductById(id: string): Promise<ProductWithRelations | null> {
    return this.prisma.product.findUnique({
      where: { id },
      include: PRODUCT_INCLUDE,
    });
  }

  public async createProduct(
    shopId: string,
    data: CreateProductInput,
  ): Promise<ProductWithRelations> {
    return this.prisma.product.create({
      data: {
        shopId,
        categoryId: data.categoryId,
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl,
        isActive: data.isActive,
        variants: {
          create: data.variants.map((variant) => ({
            sku: variant.sku,
            name: variant.name,
            unit: variant.unit,
            price: variant.price,
            isActive: variant.isActive,
          })),
        },
      },
      include: PRODUCT_INCLUDE,
    });
  }

  public async updateProduct(
    productId: string,
    data: Omit<UpdateProductInput, "id">,
  ): Promise<ProductWithRelations> {
    return this.prisma.product.update({
      where: { id: productId },
      data,
      include: PRODUCT_INCLUDE,
    });
  }

  public async deleteProduct(productId: string): Promise<void> {
    await this.prisma.product.delete({ where: { id: productId } });
  }

  public async findProductsByShop(
    shopId: string,
    query: ListShopProductsInput,
  ): Promise<PaginatedProductsResult> {
    const where: Prisma.ProductWhereInput = {
      shopId,
      ...(query.search ? { name: { contains: query.search, mode: "insensitive" } } : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: PRODUCT_INCLUDE,
        skip,
        take: query.limit,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitFor(query.limit))),
      },
    };
  }

  public async searchProducts(query: SearchProductsInput): Promise<PaginatedProductsResult> {
    const priceFilter: Prisma.DecimalFilter | undefined =
      query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
            ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
          }
        : undefined;

    const where: Prisma.ProductWhereInput = {
      shop: { status: ShopStatus.APPROVED },
      ...(query.onlyActive ? { isActive: true } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.shopId ? { shopId: query.shopId } : {}),
      variants: {
        some: {
          ...(query.onlyActive ? { isActive: true } : {}),
          ...(priceFilter ? { price: priceFilter } : {}),
        },
      },
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: "insensitive" } },
              { description: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    if (query.sortBy === "newest") {
      const [items, total] = await this.prisma.$transaction([
        this.prisma.product.findMany({
          where,
          include: PRODUCT_INCLUDE,
          skip,
          take: query.limit,
          orderBy: { createdAt: "desc" },
        }),
        this.prisma.product.count({ where }),
      ]);

      return {
        items,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.limit)),
        },
      };
    }

    // Sort accurately across variants by lowest variant price (Elasticsearch handles this at scale via IProductSearchService)
    const allMatching = await this.prisma.product.findMany({
      where,
      include: PRODUCT_INCLUDE,
    });

    allMatching.sort((a, b) => {
      const priceA = getLowestVariantPrice(a);
      const priceB = getLowestVariantPrice(b);
      return query.sortBy === "price_asc" ? priceA - priceB : priceB - priceA;
    });

    const total = allMatching.length;
    const items = allMatching.slice(skip, skip + query.limit);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async findVariantById(variantId: string): Promise<VariantWithProductAndShop | null> {
    return this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: {
          include: {
            shop: {
              select: {
                id: true,
                shopName: true,
                status: true,
                isOpen: true,
                deliveryFee: true,
                minOrderAmount: true,
              },
            },
          },
        },
      },
    });
  }

  public async findVariantBySku(sku: string): Promise<ProductVariant | null> {
    return this.prisma.productVariant.findUnique({ where: { sku } });
  }

  public async addVariant(data: AddVariantInput): Promise<ProductVariant> {
    return this.prisma.productVariant.create({
      data: {
        productId: data.productId,
        sku: data.sku,
        name: data.name,
        unit: data.unit,
        price: data.price,
        isActive: data.isActive,
      },
    });
  }

  public async updateVariant(
    variantId: string,
    data: Omit<UpdateVariantInput, "id">,
  ): Promise<ProductVariant> {
    return this.prisma.productVariant.update({
      where: { id: variantId },
      data,
    });
  }

  public async deleteVariant(variantId: string): Promise<void> {
    await this.prisma.productVariant.delete({ where: { id: variantId } });
  }

  public async countProductVariants(productId: string): Promise<number> {
    return this.prisma.productVariant.count({ where: { productId } });
  }
}

function limitFor(limit: number): number {
  return Math.max(1, limit);
}

function getLowestVariantPrice(product: ProductWithRelations): number {
  if (product.variants.length === 0) return 0;
  return Math.min(...product.variants.map((variant) => Number(variant.price)));
}
