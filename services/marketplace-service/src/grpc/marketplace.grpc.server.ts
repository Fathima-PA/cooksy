import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import type { Category, ProductVariant, Shop } from "@prisma/client";
import { ZodError } from "zod";
import type { ILogger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError } from "../errors/app-error";
import type { ProductWithRelations } from "../modules/product/product.repository.interface";
import {
  addVariantSchema,
  createCategorySchema,
  createProductSchema,
  listShopProductsSchema,
  searchProductsSchema,
  updateProductSchema,
  updateVariantSchema,
} from "../modules/product/product.schema";
import type { ProductService } from "../modules/product/product.service";
import {
  adminListShopsSchema,
  adminUpdateShopStatusSchema,
  listPublicShopsSchema,
  updateShopSchema,
  upsertShopSchema,
} from "../modules/shop/shop.schema";
import type { ShopService } from "../modules/shop/shop.service";
import type { ITokenVerifier } from "../utils/token-verifier";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/marketplace.proto");

interface GrpcContext {
  requestId?: string;
  authHeader?: string;
}

function mapHttpStatusToGrpc(statusCode: HttpStatus): grpc.status {
  switch (statusCode) {
    case HttpStatus.BAD_REQUEST:
      return grpc.status.INVALID_ARGUMENT;
    case HttpStatus.UNAUTHORIZED:
      return grpc.status.UNAUTHENTICATED;
    case HttpStatus.FORBIDDEN:
      return grpc.status.PERMISSION_DENIED;
    case HttpStatus.NOT_FOUND:
      return grpc.status.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return grpc.status.ALREADY_EXISTS;
    case HttpStatus.TOO_MANY_REQUESTS:
      return grpc.status.RESOURCE_EXHAUSTED;
    default:
      return grpc.status.INTERNAL;
  }
}

export class MarketplaceGrpcServer {
  private readonly server: grpc.Server;

  constructor(
    private readonly shopService: ShopService,
    private readonly productService: ProductService,
    private readonly tokenVerifier: ITokenVerifier,
    private readonly logger: ILogger,
  ) {
    this.server = new grpc.Server();
    this.registerService();
  }

  private registerService(): void {
    const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
      keepCase: false,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });

    const grpcPkg = grpc.loadPackageDefinition(packageDefinition) as unknown as {
      cooksy: {
        marketplace: {
          v1: {
            MarketplaceService: { service: grpc.ServiceDefinition };
          };
        };
      };
    };

    const implementation: grpc.UntypedServiceImplementation = {
      UpsertMyShop: this.wrapHandler<Record<string, unknown>>("UpsertMyShop", async (req, ctx) => {
        const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        const input = upsertShopSchema.parse({
          ...req,
          operatingHours: req.operatingHours || undefined,
          description: req.description || undefined,
          logoUrl: req.logoUrl || undefined,
          coverImageUrl: req.coverImageUrl || undefined,
          licenseDocUrl: req.licenseDocUrl || undefined,
          idDocUrl: req.idDocUrl || undefined,
          storefrontImageUrl: req.storefrontImageUrl || undefined,
        });
        const shop = await this.shopService.upsertMyShop(claims.userId, input);
        return { shop: this.serializeShop(shop) };
      }),

      GetMyShop: this.wrapHandler<Record<string, unknown>>("GetMyShop", async (_req, ctx) => {
        const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        const shop = await this.shopService.getMyShop(claims.userId);
        return { shop: this.serializeShop(shop) };
      }),

      UpdateMyShop: this.wrapHandler<Record<string, unknown>>("UpdateMyShop", async (req, ctx) => {
        const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        const input = updateShopSchema.parse(req);
        const shop = await this.shopService.updateMyShop(claims.userId, input);
        return { shop: this.serializeShop(shop) };
      }),

      ListPublicShops: this.wrapHandler<Record<string, unknown>>("ListPublicShops", async (req) => {
        const query = listPublicShopsSchema.parse({
          page: req.page || 1,
          limit: req.limit || 12,
          category: req.category || undefined,
          search: req.search || undefined,
          onlyOpen: typeof req.onlyOpen === "boolean" ? req.onlyOpen : undefined,
          deliveryAvailable:
            typeof req.deliveryAvailable === "boolean" ? req.deliveryAvailable : undefined,
        });
        const result = await this.shopService.listPublicShops(query);
        return {
          items: result.items.map((shop) => this.serializeShop(shop)),
          pagination: result.pagination,
        };
      }),

      GetPublicShop: this.wrapHandler<{ id: string }>("GetPublicShop", async (req) => {
        const shop = await this.shopService.getPublicShop(req.id);
        return { shop: this.serializeShop(shop) };
      }),

      AdminListShops: this.wrapHandler<Record<string, unknown>>(
        "AdminListShops",
        async (req, ctx) => {
          const admin = await this.tokenVerifier.verifyAdminToken(ctx.authHeader);
          const query = adminListShopsSchema.parse({
            page: req.page || 1,
            limit: req.limit || 20,
            status: req.status || undefined,
            search: req.search || undefined,
          });
          const result = await this.shopService.adminListShops(query, admin.email);
          return {
            items: result.items.map((shop) => this.serializeShop(shop)),
            pagination: result.pagination,
          };
        },
      ),

      AdminUpdateShopStatus: this.wrapHandler<Record<string, unknown>>(
        "AdminUpdateShopStatus",
        async (req, ctx) => {
          const admin = await this.tokenVerifier.verifyAdminToken(ctx.authHeader);
          const input = adminUpdateShopStatusSchema.parse({
            shopId: req.shopId,
            status: req.status,
            rejectionReason: req.rejectionReason || undefined,
          });
          const shop = await this.shopService.adminUpdateShopStatus(input, admin.email);
          return { shop: this.serializeShop(shop) };
        },
      ),

      ListCategories: this.wrapHandler<Record<string, unknown>>("ListCategories", async () => {
        const categories = await this.productService.listCategories();
        return { items: categories.map((cat) => this.serializeCategory(cat)) };
      }),

      CreateCategory: this.wrapHandler<Record<string, unknown>>(
        "CreateCategory",
        async (req, ctx) => {
          const admin = await this.tokenVerifier.verifyAdminToken(ctx.authHeader);
          const input = createCategorySchema.parse({
            name: req.name,
            description: req.description || undefined,
            imageUrl: req.imageUrl || undefined,
            parentCategoryId: req.parentCategoryId || undefined,
          });
          const category = await this.productService.createCategory(input, admin.email);
          return { category: this.serializeCategory(category) };
        },
      ),

      CreateProduct: this.wrapHandler<Record<string, unknown>>(
        "CreateProduct",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const input = createProductSchema.parse({
            categoryId: req.categoryId,
            name: req.name,
            description: req.description || undefined,
            imageUrl: req.imageUrl || undefined,
            isActive: typeof req.isActive === "boolean" ? req.isActive : true,
            variants: Array.isArray(req.variants) ? req.variants : [],
          });
          const product = await this.productService.createProduct(claims.userId, input);
          return { product: this.serializeProduct(product) };
        },
      ),

      ListMyProducts: this.wrapHandler<Record<string, unknown>>(
        "ListMyProducts",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const query = listShopProductsSchema.parse({
            page: req.page || 1,
            limit: req.limit || 20,
            search: req.search || undefined,
          });
          const result = await this.productService.listMyProducts(claims.userId, query);
          return {
            items: result.items.map((item) => this.serializeProduct(item)),
            pagination: result.pagination,
          };
        },
      ),

      GetProductById: this.wrapHandler<{ id: string }>("GetProductById", async (req) => {
        const product = await this.productService.getProductById(req.id);
        return { product: this.serializeProduct(product) };
      }),

      UpdateProduct: this.wrapHandler<Record<string, unknown>>(
        "UpdateProduct",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const input = updateProductSchema.parse(req);
          const product = await this.productService.updateProduct(claims.userId, input);
          return { product: this.serializeProduct(product) };
        },
      ),

      DeleteProduct: this.wrapHandler<{ id: string }>("DeleteProduct", async (req, ctx) => {
        const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        await this.productService.deleteProduct(claims.userId, req.id);
        return { success: true, message: "Product deleted successfully" };
      }),

      AddProductVariant: this.wrapHandler<Record<string, unknown>>(
        "AddProductVariant",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const input = addVariantSchema.parse(req);
          const variant = await this.productService.addVariant(claims.userId, input);
          return { variant: this.serializeVariant(variant) };
        },
      ),

      UpdateProductVariant: this.wrapHandler<Record<string, unknown>>(
        "UpdateProductVariant",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const input = updateVariantSchema.parse(req);
          const variant = await this.productService.updateVariant(claims.userId, input);
          return { variant: this.serializeVariant(variant) };
        },
      ),

      DeleteProductVariant: this.wrapHandler<{ id: string }>(
        "DeleteProductVariant",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          await this.productService.deleteVariant(claims.userId, req.id);
          return { success: true, message: "Variant deleted successfully" };
        },
      ),

      GetVariantById: this.wrapHandler<{ id: string }>("GetVariantById", async (req) => {
        const variant = await this.productService.getVariantById(req.id);
        return {
          variantId: variant.id,
          productId: variant.productId,
          productName: variant.product.name,
          productImageUrl: variant.product.imageUrl ?? undefined,
          variantName: variant.name,
          sku: variant.sku,
          unit: variant.unit,
          price: Number(variant.price),
          variantActive: variant.isActive,
          productActive: variant.product.isActive,
          shopId: variant.product.shop.id,
          shopName: variant.product.shop.shopName,
          shopStatus: variant.product.shop.status,
          shopIsOpen: variant.product.shop.isOpen,
          shopDeliveryFee: Number(variant.product.shop.deliveryFee),
          shopMinOrderAmount: Number(variant.product.shop.minOrderAmount),
        };
      }),

      SearchProducts: this.wrapHandler<Record<string, unknown>>("SearchProducts", async (req) => {
        const query = searchProductsSchema.parse({
          page: req.page || 1,
          limit: req.limit || 12,
          search: req.search || undefined,
          categoryId: req.categoryId || undefined,
          shopId: req.shopId || undefined,
          minPrice: typeof req.minPrice === "number" ? req.minPrice : undefined,
          maxPrice: typeof req.maxPrice === "number" ? req.maxPrice : undefined,
          sortBy: req.sortBy || undefined,
          onlyActive: typeof req.onlyActive === "boolean" ? req.onlyActive : true,
        });
        const result = await this.productService.searchProducts(query);
        return {
          items: result.items.map((item) => this.serializeProduct(item)),
          pagination: result.pagination,
        };
      }),
    };

    this.server.addService(
      grpcPkg.cooksy.marketplace.v1.MarketplaceService.service,
      implementation,
    );
  }

  private wrapHandler<TReq>(
    methodName: string,
    handler: (request: TReq, ctx: GrpcContext) => Promise<unknown>,
  ): grpc.handleUnaryCall<TReq, unknown> {
    return (call, callback) => {
      const requestId = this.readMetadataValue(call.metadata, "x-request-id");
      const authHeader = this.readMetadataValue(call.metadata, "authorization");

      handler(call.request, { requestId, authHeader })
        .then((response) => {
          this.logger.info("Marketplace gRPC completed", { requestId, method: methodName });
          callback(null, response);
        })
        .catch((error: unknown) => {
          callback(this.toGrpcError(error, methodName, requestId));
        });
    };
  }

  private toGrpcError(error: unknown, methodName: string, requestId?: string): grpc.ServiceError {
    const metadata = new grpc.Metadata();

    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      metadata.set("x-error-code", "VALIDATION_ERROR");
      metadata.set("x-error-details", JSON.stringify(details));
      return this.buildServiceError(
        grpc.status.INVALID_ARGUMENT,
        "Invalid request payload",
        metadata,
      );
    }

    if (error instanceof AppError) {
      metadata.set("x-error-code", error.code);
      if (error.details !== undefined) {
        metadata.set("x-error-details", JSON.stringify(error.details));
      }
      return this.buildServiceError(mapHttpStatusToGrpc(error.statusCode), error.message, metadata);
    }

    const unexpected = error instanceof Error ? error : new Error(String(error));
    metadata.set("x-error-code", "INTERNAL_SERVER_ERROR");
    this.logger.error("Unhandled Marketplace gRPC error", {
      requestId,
      method: methodName,
      message: unexpected.message,
      stack: unexpected.stack,
    });
    return this.buildServiceError(
      grpc.status.INTERNAL,
      "Something went wrong on our side",
      metadata,
    );
  }

  private buildServiceError(
    code: grpc.status,
    message: string,
    metadata: grpc.Metadata,
  ): grpc.ServiceError {
    return Object.assign(new Error(message), {
      name: "ServiceError",
      code,
      details: message,
      metadata,
    });
  }

  private readMetadataValue(metadata: grpc.Metadata, key: string): string | undefined {
    const value = metadata.get(key)[0];
    return typeof value === "string" ? value : undefined;
  }

  private serializeShop(shop: Shop) {
    return {
      id: shop.id,
      ownerUserId: shop.ownerUserId,
      ownerName: shop.ownerName,
      shopName: shop.shopName,
      category: shop.category,
      phone: shop.phone,
      email: shop.email,
      description: shop.description ?? undefined,
      state: shop.state,
      district: shop.district,
      address: shop.address,
      pincode: shop.pincode,
      latitude: shop.latitude !== null ? Number(shop.latitude) : undefined,
      longitude: shop.longitude !== null ? Number(shop.longitude) : undefined,
      operatingHours: shop.operatingHours,
      deliveryAvailable: shop.deliveryAvailable,
      pickupAvailable: shop.pickupAvailable,
      minOrderAmount: Number(shop.minOrderAmount),
      deliveryFee: Number(shop.deliveryFee),
      logoUrl: shop.logoUrl ?? undefined,
      coverImageUrl: shop.coverImageUrl ?? undefined,
      licenseDocUrl: shop.licenseDocUrl ?? undefined,
      idDocUrl: shop.idDocUrl ?? undefined,
      storefrontImageUrl: shop.storefrontImageUrl ?? undefined,
      status: shop.status,
      rejectionReason: shop.rejectionReason ?? undefined,
      isOpen: shop.isOpen,
      createdAt: shop.createdAt.toISOString(),
      updatedAt: shop.updatedAt.toISOString(),
    };
  }

  private serializeCategory(category: Category) {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description ?? undefined,
      imageUrl: category.imageUrl ?? undefined,
      parentCategoryId: category.parentCategoryId ?? undefined,
    };
  }

  private serializeVariant(variant: ProductVariant) {
    return {
      id: variant.id,
      productId: variant.productId,
      sku: variant.sku,
      name: variant.name,
      unit: variant.unit,
      price: Number(variant.price),
      isActive: variant.isActive,
    };
  }

  private serializeProduct(product: ProductWithRelations) {
    return {
      id: product.id,
      shopId: product.shopId,
      shopName: product.shop.shopName,
      categoryId: product.categoryId,
      categoryName: product.category.name,
      name: product.name,
      description: product.description ?? undefined,
      imageUrl: product.imageUrl ?? undefined,
      isActive: product.isActive,
      shopIsOpen: product.shop.isOpen,
      variants: product.variants.map((variant) => this.serializeVariant(variant)),
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }

  public start(port: number): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server.bindAsync(
        `0.0.0.0:${port}`,
        grpc.ServerCredentials.createInsecure(),
        (err, boundPort) => {
          if (err) {
            reject(err);
            return;
          }
          this.logger.info(`Marketplace gRPC server running on 0.0.0.0:${boundPort}`);
          resolve(boundPort);
        },
      );
    });
  }

  public stop(): Promise<void> {
    return new Promise((resolve) => {
      this.server.tryShutdown((err) => {
        if (err) {
          this.server.forceShutdown();
        }
        resolve();
      });
    });
  }
}
