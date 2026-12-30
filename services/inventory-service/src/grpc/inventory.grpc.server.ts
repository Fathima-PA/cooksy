import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { ZodError } from "zod";
import type { ILogger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError } from "../errors/app-error";
import {
  adjustStockSchema,
  getMovementsSchema,
  reserveStockSchema,
  upsertStockSchema,
} from "../modules/inventory/inventory.schema";
import type { InventoryService } from "../modules/inventory/inventory.service";
import type { ITokenVerifier } from "../utils/token-verifier";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/inventory.proto");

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

export class InventoryGrpcServer {
  private readonly server: grpc.Server;

  constructor(
    private readonly inventoryService: InventoryService,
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
        inventory: {
          v1: {
            InventoryService: { service: grpc.ServiceDefinition };
          };
        };
      };
    };

    const implementation: grpc.UntypedServiceImplementation = {
      UpsertStock: this.wrapHandler<Record<string, unknown>>("UpsertStock", async (req, ctx) => {
        this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        const input = upsertStockSchema.parse({
          productVariantId: req.productVariantId,
          quantityOnHand: req.quantityOnHand,
          reorderLevel: typeof req.reorderLevel === "number" ? req.reorderLevel : undefined,
          isAvailable: typeof req.isAvailable === "boolean" ? req.isAvailable : undefined,
          note: req.note || undefined,
        });
        const item = await this.inventoryService.upsertStock(
          ctx.authHeader as string,
          input,
          ctx.requestId,
        );
        return { item };
      }),

      AdjustStock: this.wrapHandler<Record<string, unknown>>("AdjustStock", async (req, ctx) => {
        this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
        const input = adjustStockSchema.parse({
          productVariantId: req.productVariantId,
          changeQuantity: req.changeQuantity,
          reason: req.reason || undefined,
          note: req.note || undefined,
        });
        const item = await this.inventoryService.adjustStock(
          ctx.authHeader as string,
          input,
          ctx.requestId,
        );
        return { item };
      }),

      GetShopInventory: this.wrapHandler<Record<string, unknown>>(
        "GetShopInventory",
        async (_req, ctx) => {
          this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const items = await this.inventoryService.getShopInventory(
            ctx.authHeader as string,
            ctx.requestId,
          );
          return { items };
        },
      ),

      GetStockMovements: this.wrapHandler<Record<string, unknown>>(
        "GetStockMovements",
        async (req, ctx) => {
          this.tokenVerifier.verifyUserWithRole(ctx.authHeader, "SHOPKEEPER");
          const input = getMovementsSchema.parse({
            productVariantId: req.productVariantId,
            limit: req.limit || 20,
          });
          const movements = await this.inventoryService.getStockMovements(
            ctx.authHeader as string,
            input,
            ctx.requestId,
          );
          return {
            items: movements.map((m) => ({
              id: m.id,
              inventoryItemId: m.inventoryItemId,
              changeQuantity: m.changeQuantity,
              reason: m.reason,
              referenceId: m.referenceId ?? undefined,
              note: m.note ?? undefined,
              createdAt: m.createdAt.toISOString(),
            })),
          };
        },
      ),

      GetStockByVariant: this.wrapHandler<{ productVariantId: string }>(
        "GetStockByVariant",
        async (req) => {
          const item = await this.inventoryService.getStockByVariant(req.productVariantId);
          return { item };
        },
      ),

      GetStockByVariants: this.wrapHandler<{ productVariantIds?: string[] }>(
        "GetStockByVariants",
        async (req) => {
          const items = await this.inventoryService.getStockByVariants(req.productVariantIds ?? []);
          return { items };
        },
      ),

      ReserveStock: this.wrapHandler<Record<string, unknown>>("ReserveStock", async (req) => {
        const input = reserveStockSchema.parse(req);
        await this.inventoryService.reserveStock(input);
        return { success: true, message: "Stock reserved successfully" };
      }),

      ReleaseReservation: this.wrapHandler<{ orderId: string }>(
        "ReleaseReservation",
        async (req) => {
          await this.inventoryService.releaseReservation(req.orderId);
          return { success: true, message: "Stock reservation released" };
        },
      ),

      CommitReservation: this.wrapHandler<{ orderId: string }>("CommitReservation", async (req) => {
        await this.inventoryService.commitReservation(req.orderId);
        return { success: true, message: "Stock reservation committed" };
      }),
    };

    this.server.addService(grpcPkg.cooksy.inventory.v1.InventoryService.service, implementation);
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
          this.logger.info("Inventory gRPC completed", { requestId, method: methodName });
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
    this.logger.error("Unhandled Inventory gRPC error", {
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
          this.logger.info(`Inventory gRPC server running on 0.0.0.0:${boundPort}`);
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
