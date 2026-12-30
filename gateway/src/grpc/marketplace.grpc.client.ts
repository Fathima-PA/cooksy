import * as grpc from "@grpc/grpc-js";
import {
  type GrpcCallContext,
  type RawGrpcClient,
  invokeGrpcUnary,
  loadGrpcObject,
} from "../utils/grpc-helper";

export class MarketplaceGrpcClient {
  private readonly client: RawGrpcClient;

  constructor(address: string) {
    const pkg = loadGrpcObject("marketplace.proto") as {
      cooksy: {
        marketplace: {
          v1: {
            MarketplaceService: new (addr: string, creds: grpc.ChannelCredentials) => RawGrpcClient;
          };
        };
      };
    };

    const ServiceCtor = pkg.cooksy.marketplace.v1.MarketplaceService;
    this.client = new ServiceCtor(address, grpc.credentials.createInsecure());
  }

  public call<TReq = unknown, TRes = Record<string, unknown>>(
    methodName: string,
    payload: TReq,
    ctx: GrpcCallContext,
  ): Promise<TRes> {
    return invokeGrpcUnary<TReq, TRes>(this.client, methodName, payload, ctx);
  }
}
