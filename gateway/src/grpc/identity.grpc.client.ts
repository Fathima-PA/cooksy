import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

const PROTO_PATH = path.resolve(__dirname, "../../../proto/identity.proto");
const DEFAULT_DEADLINE_MS = 15_000;

export interface GrpcCallContext {
  requestId?: string;
  authHeader?: string;
}

export interface PublicUserResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
}

export interface AuthRpcResponse {
  user: PublicUserResponse;
  accessToken: string;
  refreshToken: string;
}

export interface MessageRpcResponse {
  success: boolean;
  message: string;
}

export interface AdminLoginRpcResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  tokenType: string;
  admin: {
    sub: string;
    email: string;
    roles: string[];
  };
}

export interface AdminUserRpcItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListUsersRpcResponse {
  items: AdminUserRpcItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type RawGrpcClient = grpc.Client & Record<string, (...args: unknown[]) => void>;

export class IdentityGrpcClient {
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
        identity: {
          v1: {
            IdentityService: new (addr: string, creds: grpc.ChannelCredentials) => RawGrpcClient;
          };
        };
      };
    };

    const IdentityServiceClient = grpcPkg.cooksy.identity.v1.IdentityService;
    this.client = new IdentityServiceClient(address, grpc.credentials.createInsecure());
  }

  public async signup(
    payload: {
      fullName?: string;
      email?: string;
      phone?: string;
      password?: string;
      confirmPassword?: string;
      role?: string;
    },
    ctx: GrpcCallContext,
  ): Promise<AuthRpcResponse> {
    const result = await this.invokeUnary<typeof payload, AuthRpcResponse>("Signup", payload, ctx);
    return this.normalizeAuthResponse(result);
  }

  public async login(
    payload: {
      email?: string;
      password?: string;
      expectedRole?: string;
    },
    ctx: GrpcCallContext,
  ): Promise<AuthRpcResponse> {
    const result = await this.invokeUnary<typeof payload, AuthRpcResponse>("Login", payload, ctx);
    return this.normalizeAuthResponse(result);
  }

  public verifyOtp(
    payload: { email?: string; otp?: string; purpose?: string },
    ctx: GrpcCallContext,
  ): Promise<MessageRpcResponse> {
    return this.invokeUnary("VerifyOtp", payload, ctx);
  }

  public resendOtp(
    payload: { email?: string; purpose?: string },
    ctx: GrpcCallContext,
  ): Promise<MessageRpcResponse> {
    return this.invokeUnary("ResendOtp", payload, ctx);
  }

  public forgotPassword(
    payload: { email?: string },
    ctx: GrpcCallContext,
  ): Promise<MessageRpcResponse> {
    return this.invokeUnary("ForgotPassword", payload, ctx);
  }

  public resetPassword(
    payload: { email?: string; otp?: string; newPassword?: string; confirmPassword?: string },
    ctx: GrpcCallContext,
  ): Promise<MessageRpcResponse> {
    return this.invokeUnary("ResetPassword", payload, ctx);
  }

  public adminLogin(
    payload: { email?: string; password?: string },
    ctx: GrpcCallContext,
  ): Promise<AdminLoginRpcResponse> {
    return this.invokeUnary("AdminLogin", payload, ctx);
  }

  public async listUsers(
    payload: {
      page: number;
      limit: number;
      role?: string;
      search?: string;
      isEmailVerified?: boolean;
      isActive?: boolean;
    },
    ctx: GrpcCallContext,
  ): Promise<ListUsersRpcResponse> {
    const result = await this.invokeUnary<typeof payload, ListUsersRpcResponse>(
      "ListUsers",
      payload,
      ctx,
    );
    return {
      items: (result.items ?? []).map((item) => ({
        ...item,
        phone: item.phone ?? null,
      })),
      pagination: result.pagination,
    };
  }

  private normalizeAuthResponse(result: AuthRpcResponse): AuthRpcResponse {
    return {
      ...result,
      user: {
        ...result.user,
        phone: result.user.phone ?? null,
      },
    };
  }

  private invokeUnary<TReq, TRes>(
    methodName: string,
    request: TReq,
    ctx: GrpcCallContext,
  ): Promise<TRes> {
    const metadata = new grpc.Metadata();
    if (ctx.requestId) {
      metadata.set("x-request-id", ctx.requestId);
    }
    if (ctx.authHeader) {
      metadata.set("authorization", ctx.authHeader);
    }

    const options: grpc.CallOptions = {
      deadline: new Date(Date.now() + DEFAULT_DEADLINE_MS),
    };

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
            reject(err);
            return;
          }
          resolve(response);
        },
      );
    });
  }
}
