import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { HttpStatus } from "../enums/http-status.enum";
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../errors/app-error";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/marketplace.proto");
const DEADLINE_MS = 10_000;

export interface ShopSummary {
  id: string;
  status: string;
}

export interface VariantLookup {
  variantId: string;
  shopId: string;
  shopStatus: string;
}

export interface IMarketplaceClient {
  getMyShop(authHeader: string, requestId?: string): Promise<ShopSummary>;
  getVariantById(variantId: string, requestId?: string): Promise<VariantLookup>;
}

type RawGrpcClient = grpc.Client & Record<string, (...args: unknown[]) => void>;

export class MarketplaceGrpcClient implements IMarketplaceClient {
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
        marketplace: {
          v1: {
            MarketplaceService: new (addr: string, creds: grpc.ChannelCredentials) => RawGrpcClient;
          };
        };
      };
    };

    const MarketplaceServiceClient = grpcPkg.cooksy.marketplace.v1.MarketplaceService;
    this.client = new MarketplaceServiceClient(address, grpc.credentials.createInsecure());
  }

  public async getMyShop(authHeader: string, requestId?: string): Promise<ShopSummary> {
    const res = await this.invokeUnary<Record<string, never>, { shop: ShopSummary }>(
      "GetMyShop",
      {},
      { authHeader, requestId },
    );
    return res.shop;
  }

  public async getVariantById(variantId: string, requestId?: string): Promise<VariantLookup> {
    return this.invokeUnary<{ id: string }, VariantLookup>(
      "GetVariantById",
      { id: variantId },
      { requestId },
    );
  }

  private invokeUnary<TReq, TRes>(
    methodName: string,
    request: TReq,
    ctx: { authHeader?: string; requestId?: string },
  ): Promise<TRes> {
    const metadata = new grpc.Metadata();
    if (ctx.requestId) metadata.set("x-request-id", ctx.requestId);
    if (ctx.authHeader) metadata.set("authorization", ctx.authHeader);

    const options: grpc.CallOptions = { deadline: new Date(Date.now() + DEADLINE_MS) };

    return new Promise<TRes>((resolve, reject) => {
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
            reject(this.mapGrpcError(err));
            return;
          }
          resolve(response);
        },
      );
    });
  }

  private mapGrpcError(err: grpc.ServiceError): Error {
    const message = err.details || err.message;
    switch (err.code) {
      case grpc.status.INVALID_ARGUMENT:
        return new BadRequestError(message);
      case grpc.status.UNAUTHENTICATED:
        return new UnauthorizedError(message);
      case grpc.status.PERMISSION_DENIED:
        return new ForbiddenError(message);
      case grpc.status.NOT_FOUND:
        return new NotFoundError(message);
      case grpc.status.UNAVAILABLE:
      case grpc.status.DEADLINE_EXCEEDED:
        return new AppError(
          "Marketplace service is currently unavailable",
          HttpStatus.BAD_GATEWAY,
          "BAD_GATEWAY",
        );
      default:
        return new AppError(message, HttpStatus.INTERNAL_SERVER_ERROR, "MARKETPLACE_ERROR");
    }
  }
}
