import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { ZodError } from "zod";
import type { ILogger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError } from "../errors/app-error";
import {
  addToCartSchema,
  updateCartItemSchema,
  variantRefSchema,
} from "../modules/cart/cart.schema";
import type { CartService } from "../modules/cart/cart.service";
import type { WishlistService } from "../modules/wishlist/wishlist.service";
import type { ITokenVerifier } from "../utils/token-verifier";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/commerce.proto");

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
    default:
      return grpc.status.INTERNAL;
  }
}

export class CommerceGrpcServer {
  private readonly server: grpc.Server;

  constructor(
    private readonly cartService: CartService,
    private readonly wishlistService: WishlistService,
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
        commerce: {
          v1: {
            CommerceService: { service: grpc.ServiceDefinition };
          };
        };
      };
    };

    const implementation: grpc.UntypedServiceImplementation = {
      GetCart: this.wrapHandler<Record<string, unknown>>("GetCart", async (_req, ctx) => {
        const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
        return this.cartService.getCart(claims.userId, ctx.requestId);
      }),

      AddToCart: this.wrapHandler<Record<string, unknown>>("AddToCart", async (req, ctx) => {
        const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
        const input = addToCartSchema.parse(req);
        return this.cartService.addToCart(claims.userId, input, ctx.requestId);
      }),

      UpdateCartItem: this.wrapHandler<Record<string, unknown>>(
        "UpdateCartItem",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
          const input = updateCartItemSchema.parse(req);
          return this.cartService.updateCartItem(claims.userId, input, ctx.requestId);
        },
      ),

      RemoveFromCart: this.wrapHandler<Record<string, unknown>>(
        "RemoveFromCart",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
          const input = variantRefSchema.parse(req);
          return this.cartService.removeFromCart(
            claims.userId,
            input.productVariantId,
            ctx.requestId,
          );
        },
      ),

      ClearCart: this.wrapHandler<Record<string, unknown>>("ClearCart", async (_req, ctx) => {
        const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
        return this.cartService.clearCart(claims.userId, ctx.requestId);
      }),

      GetWishlist: this.wrapHandler<Record<string, unknown>>("GetWishlist", async (_req, ctx) => {
        const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
        return this.wishlistService.getWishlist(claims.userId, ctx.requestId);
      }),

      AddToWishlist: this.wrapHandler<Record<string, unknown>>(
        "AddToWishlist",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
          const input = variantRefSchema.parse(req);
          return this.wishlistService.addToWishlist(
            claims.userId,
            input.productVariantId,
            ctx.requestId,
          );
        },
      ),

      RemoveFromWishlist: this.wrapHandler<Record<string, unknown>>(
        "RemoveFromWishlist",
        async (req, ctx) => {
          const claims = this.tokenVerifier.verifyCustomer(ctx.authHeader);
          const input = variantRefSchema.parse(req);
          return this.wishlistService.removeFromWishlist(
            claims.userId,
            input.productVariantId,
            ctx.requestId,
          );
        },
      ),
    };

    this.server.addService(grpcPkg.cooksy.commerce.v1.CommerceService.service, implementation);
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
          this.logger.info("Commerce gRPC completed", { requestId, method: methodName });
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
      return this.buildServiceError(mapHttpStatusToGrpc(error.statusCode), error.message, metadata);
    }

    const unexpected = error instanceof Error ? error : new Error(String(error));
    metadata.set("x-error-code", "INTERNAL_SERVER_ERROR");
    this.logger.error("Unhandled Commerce gRPC error", {
      requestId,
      method: methodName,
      message: unexpected.message,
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
          this.logger.info(`Commerce gRPC server running on 0.0.0.0:${boundPort}`);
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
