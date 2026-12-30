import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError, BadRequestError, NotFoundError } from "../errors/app-error";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/marketplace.proto");
const DEADLINE_MS = 10_000;

export interface VariantLookupDto {
  variantId: string;
  productId: string;
  productName: string;
  productImageUrl?: string;
  variantName: string;
  sku: string;
  unit: string;
  price: number;
  variantActive: boolean;
  productActive: boolean;
  shopId: string;
  shopName: string;
  shopStatus: string;
  shopIsOpen: boolean;
  shopDeliveryFee: number;
  shopMinOrderAmount: number;
}

export interface IMarketplaceClient {
  getVariantById(variantId: string, requestId?: string): Promise<VariantLookupDto>;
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

    const ClientCtor = grpcPkg.cooksy.marketplace.v1.MarketplaceService;
    this.client = new ClientCtor(address, grpc.credentials.createInsecure());
  }

  public getVariantById(variantId: string, requestId?: string): Promise<VariantLookupDto> {
    const metadata = new grpc.Metadata();
    if (requestId) metadata.set("x-request-id", requestId);

    const options: grpc.CallOptions = { deadline: new Date(Date.now() + DEADLINE_MS) };

    return new Promise((resolve, reject) => {
      this.client.GetVariantById(
        { id: variantId },
        metadata,
        options,
        (err: grpc.ServiceError | null, response: VariantLookupDto) => {
          if (err) {
            const message = err.details || err.message;
            if (err.code === grpc.status.NOT_FOUND) {
              reject(new NotFoundError(message));
              return;
            }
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
                  "Marketplace service is currently unavailable",
                  HttpStatus.BAD_GATEWAY,
                  "BAD_GATEWAY",
                ),
              );
              return;
            }
            reject(new AppError(message, HttpStatus.INTERNAL_SERVER_ERROR, "MARKETPLACE_ERROR"));
            return;
          }
          resolve(response);
        },
      );
    });
  }
}
