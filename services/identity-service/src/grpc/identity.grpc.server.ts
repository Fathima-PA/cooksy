import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { ZodError } from "zod";
import type { ILogger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError, UnauthorizedError } from "../errors/app-error";
import { adminLoginBodySchema, listUsersQuerySchema } from "../modules/admin/admin.schema";
import type { AdminService } from "../modules/admin/admin.service";
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  resendOtpBodySchema,
  resetPasswordBodySchema,
  signupBodySchema,
  verifyOtpBodySchema,
} from "../modules/auth/auth.schema";
import type { AuthResponseDto, AuthService } from "../modules/auth/auth.service";
import type { IKeycloakAuthService } from "../utils/keycloak-auth.service";

const PROTO_PATH = path.resolve(__dirname, "../../../../proto/identity.proto");

interface GrpcContext {
  requestId?: string;
  authHeader?: string;
}

interface SignupRpcRequest {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  role?: string;
}

interface LoginRpcRequest {
  email?: string;
  password?: string;
  expectedRole?: string;
}

interface VerifyOtpRpcRequest {
  email?: string;
  otp?: string;
  purpose?: string;
}

interface ResendOtpRpcRequest {
  email?: string;
  purpose?: string;
}

interface ForgotPasswordRpcRequest {
  email?: string;
}

interface ResetPasswordRpcRequest {
  email?: string;
  otp?: string;
  newPassword?: string;
  confirmPassword?: string;
}

interface AdminLoginRpcRequest {
  email?: string;
  password?: string;
}

interface ListUsersRpcRequest {
  page?: number;
  limit?: number;
  role?: string;
  search?: string;
  isEmailVerified?: boolean;
  isActive?: boolean;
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

export class IdentityGrpcServer {
  private readonly server: grpc.Server;

  constructor(
    private readonly authService: AuthService,
    private readonly adminService: AdminService,
    private readonly keycloakService: IKeycloakAuthService,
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
        identity: {
          v1: {
            IdentityService: { service: grpc.ServiceDefinition };
          };
        };
      };
    };

    const implementation: grpc.UntypedServiceImplementation = {
      Signup: this.wrapHandler<SignupRpcRequest>("Signup", async (req) => {
        const input = signupBodySchema.parse({
          fullName: req.fullName,
          email: req.email,
          phone: req.phone || undefined,
          password: req.password,
          confirmPassword: req.confirmPassword,
          role: req.role || undefined,
        });
        const result = await this.authService.signup(input);
        return this.serializeAuthResponse(result);
      }),

      Login: this.wrapHandler<LoginRpcRequest>("Login", async (req) => {
        const input = loginBodySchema.parse({
          email: req.email,
          password: req.password,
          expectedRole: req.expectedRole || undefined,
        });
        const result = await this.authService.login(input);
        return this.serializeAuthResponse(result);
      }),

      VerifyOtp: this.wrapHandler<VerifyOtpRpcRequest>("VerifyOtp", async (req) => {
        const input = verifyOtpBodySchema.parse({
          email: req.email,
          otp: req.otp,
          purpose: req.purpose || undefined,
        });
        await this.authService.verifyOtp(input);
        return { success: true, message: "OTP verified successfully" };
      }),

      ResendOtp: this.wrapHandler<ResendOtpRpcRequest>("ResendOtp", async (req) => {
        const input = resendOtpBodySchema.parse({
          email: req.email,
          purpose: req.purpose || undefined,
        });
        await this.authService.resendOtp(input);
        return { success: true, message: "If the account exists, a new OTP has been sent" };
      }),

      ForgotPassword: this.wrapHandler<ForgotPasswordRpcRequest>("ForgotPassword", async (req) => {
        const input = forgotPasswordBodySchema.parse({ email: req.email });
        await this.authService.forgotPassword(input);
        return {
          success: true,
          message: "If the account exists, a password reset OTP has been sent",
        };
      }),

      ResetPassword: this.wrapHandler<ResetPasswordRpcRequest>("ResetPassword", async (req) => {
        const input = resetPasswordBodySchema.parse({
          email: req.email,
          otp: req.otp,
          newPassword: req.newPassword,
          confirmPassword: req.confirmPassword,
        });
        await this.authService.resetPassword(input);
        return {
          success: true,
          message: "Password reset successful. Please log in with your new password.",
        };
      }),

      AdminLogin: this.wrapHandler<AdminLoginRpcRequest>("AdminLogin", async (req) => {
        const input = adminLoginBodySchema.parse({
          email: req.email,
          password: req.password,
        });
        const result = await this.adminService.login(input);
        return {
          accessToken: result.accessToken,
          refreshToken: result.refreshToken ?? undefined,
          expiresIn: result.expiresIn,
          tokenType: result.tokenType,
          admin: result.admin,
        };
      }),

      ListUsers: this.wrapHandler<ListUsersRpcRequest>("ListUsers", async (req, ctx) => {
        const authHeader = ctx.authHeader;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          throw new UnauthorizedError("Missing or invalid Authorization Bearer token");
        }

        const token = authHeader.slice("Bearer ".length).trim();
        if (!token) {
          throw new UnauthorizedError("Bearer token cannot be empty");
        }

        const adminClaims = await this.keycloakService.verifyAdminToken(token);
        const query = listUsersQuerySchema.parse({
          page: req.page || 1,
          limit: req.limit || 10,
          role: req.role || undefined,
          search: req.search || undefined,
          isEmailVerified:
            typeof req.isEmailVerified === "boolean" ? String(req.isEmailVerified) : undefined,
          isActive: typeof req.isActive === "boolean" ? String(req.isActive) : undefined,
        });

        const result = await this.adminService.listUsers(query, adminClaims.email);

        return {
          items: result.items.map((item) => ({
            id: item.id,
            fullName: item.fullName,
            email: item.email,
            phone: item.phone ?? undefined,
            role: item.role,
            isEmailVerified: item.isEmailVerified,
            isPhoneVerified: item.isPhoneVerified,
            isActive: item.isActive,
            createdAt: item.createdAt.toISOString(),
            updatedAt: item.updatedAt.toISOString(),
          })),
          pagination: result.pagination,
        };
      }),
    };

    this.server.addService(grpcPkg.cooksy.identity.v1.IdentityService.service, implementation);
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
          this.logger.info("gRPC request completed", { requestId, method: methodName });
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

      this.logger.warn("gRPC validation error", { requestId, method: methodName, details });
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

      this.logger.warn(error.message, {
        requestId,
        method: methodName,
        code: error.code,
        statusCode: error.statusCode,
      });
      return this.buildServiceError(mapHttpStatusToGrpc(error.statusCode), error.message, metadata);
    }

    const unexpected = error instanceof Error ? error : new Error(String(error));
    metadata.set("x-error-code", "INTERNAL_SERVER_ERROR");
    this.logger.error("Unhandled gRPC server error", {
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

  private serializeAuthResponse(result: AuthResponseDto) {
    return {
      user: {
        id: result.user.id,
        fullName: result.user.fullName,
        email: result.user.email,
        phone: result.user.phone ?? undefined,
        role: result.user.role,
        isEmailVerified: result.user.isEmailVerified,
        isPhoneVerified: result.user.isPhoneVerified,
        createdAt: result.user.createdAt.toISOString(),
      },
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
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
          this.logger.info(`Identity gRPC server running on 0.0.0.0:${boundPort}`);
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
