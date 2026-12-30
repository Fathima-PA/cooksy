import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError, BadRequestError } from "../errors/app-error";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/inventory.proto");
const DEADLINE_MS = 10_000;

export interface InventoryStockDto {
  productVariantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableStock: number;
  isAvailable: boolean;
}

export interface IInventoryClient {
  getStockByVariant(productVariantId: string, requestId?: string): Promise<InventoryStockDto>;
  getStockByVariants(productVariantIds: string[], requestId?: string): Promise<InventoryStockDto[]>;
}

type RawGrpcClient = grpc.Client & Record<string, (...args: unknown[]) => void>;

export class InventoryGrpcClient implements IInventoryClient {
  private readonly client: RawGrpcClient;

  constructor(address: string) {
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
            InventoryService: new (addr: string, creds: grpc.ChannelCredentials) => RawGrpcClient;
          };
        };
      };
    };

    const ClientCtor = grpcPkg.cooksy.inventory.v1.InventoryService;
    this.client = new ClientCtor(address, grpc.credentials.createInsecure());
  }

  public async getStockByVariant(
    productVariantId: string,
    requestId?: string,
  ): Promise<InventoryStockDto> {
    const res = await this.invokeUnary<{ productVariantId: string }, { item: InventoryStockDto }>(
      "GetStockByVariant",
      { productVariantId },
      requestId,
    );
    return res.item;
  }

  public async getStockByVariants(
    productVariantIds: string[],
    requestId?: string,
  ): Promise<InventoryStockDto[]> {
    if (productVariantIds.length === 0) return [];
    const res = await this.invokeUnary<
      { productVariantIds: string[] },
      { items: InventoryStockDto[] }
    >("GetStockByVariants", { productVariantIds }, requestId);
    return res.items ?? [];
  }

  private invokeUnary<TReq, TRes>(
    methodName: string,
    request: TReq,
    requestId?: string,
  ): Promise<TRes> {
    const metadata = new grpc.Metadata();
    if (requestId) metadata.set("x-request-id", requestId);

    const options: grpc.CallOptions = { deadline: new Date(Date.now() + DEADLINE_MS) };

    return new Promise((resolve, reject) => {
      const rpcMethod = this.client[methodName];
      if (typeof rpcMethod !== "function") {
        reject(new Error(`gRPC method ${methodName} is not registered`));
        return;
      }

      rpcMethod.call(
        this.client,
        request,
        metadata,
        options,
        (err: grpc.ServiceError | null, response: TRes) => {
          if (err) {
            const message = err.details || err.message;
            if (err.code === grpc.status.INVALID_ARGUMENT) {
              reject(new BadRequestError(message));
              return;
            }
            if (
              err.code === grpc.status.UNAVAILABLE ||
              err.code === grpc.status.DEADLINE_EXCEEDED
            ) {
              reject(
                new AppError(
                  "Inventory service is currently unavailable",
                  HttpStatus.BAD_GATEWAY,
                  "BAD_GATEWAY",
                ),
              );
              return;
            }
            reject(new AppError(message, HttpStatus.INTERNAL_SERVER_ERROR, "INVENTORY_ERROR"));
            return;
          }
          resolve(response);
        },
      );
    });
  }
}
