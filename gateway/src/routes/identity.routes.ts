import * as grpc from "@grpc/grpc-js";
import { type NextFunction, type Request, type Response, Router } from "express";
import { logger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import type { GrpcCallContext, IdentityGrpcClient } from "../grpc/identity.grpc.client";

function getCallContext(req: Request): GrpcCallContext {
  const requestIdHeader = req.headers["x-request-id"];
  const requestId = typeof requestIdHeader === "string" ? requestIdHeader : undefined;
  const authHeader = req.header("authorization");
  return { requestId, authHeader };
}

function parseOptionalBool(value: unknown): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function mapGrpcStatusToHttp(code: grpc.status): HttpStatus {
  switch (code) {
    case grpc.status.INVALID_ARGUMENT:
      return HttpStatus.BAD_REQUEST;
    case grpc.status.UNAUTHENTICATED:
      return HttpStatus.UNAUTHORIZED;
    case grpc.status.PERMISSION_DENIED:
      return HttpStatus.FORBIDDEN;
    case grpc.status.NOT_FOUND:
      return HttpStatus.NOT_FOUND;
    case grpc.status.ALREADY_EXISTS:
      return HttpStatus.CONFLICT;
    case grpc.status.RESOURCE_EXHAUSTED:
      return HttpStatus.TOO_MANY_REQUESTS;
    case grpc.status.UNAVAILABLE:
    case grpc.status.DEADLINE_EXCEEDED:
      return HttpStatus.BAD_GATEWAY;
    default:
      return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}

function isGrpcServiceError(err: unknown): err is grpc.ServiceError {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "number"
  );
}

function handleGrpcError(err: unknown, req: Request, res: Response): void {
  const requestId = req.headers["x-request-id"];

  if (isGrpcServiceError(err)) {
    const statusCode = mapGrpcStatusToHttp(err.code);
    const codeFromMeta = err.metadata?.get("x-error-code")[0];
    const detailsFromMeta = err.metadata?.get("x-error-details")[0];

    const errorCode =
      statusCode === HttpStatus.BAD_GATEWAY
        ? "BAD_GATEWAY"
        : typeof codeFromMeta === "string"
          ? codeFromMeta
          : "IDENTITY_SERVICE_ERROR";

    const message =
      statusCode === HttpStatus.BAD_GATEWAY
        ? "identity-service is currently unavailable"
        : err.details || err.message;

    let parsedDetails: unknown;
    if (typeof detailsFromMeta === "string") {
      try {
        parsedDetails = JSON.parse(detailsFromMeta);
      } catch {
        parsedDetails = undefined;
      }
    }

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      logger.error("gRPC upstream error", { requestId, statusCode, errorCode, message });
    }

    res.status(statusCode).json({
      success: false,
      error: {
        code: errorCode,
        message,
        ...(parsedDetails !== undefined ? { details: parsedDetails } : {}),
      },
      requestId,
    });
    return;
  }

  logger.error("Unexpected gateway error", {
    requestId,
    message: err instanceof Error ? err.message : String(err),
  });

  res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Something went wrong on our side",
    },
    requestId,
  });
}

function asyncRoute(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, _next: NextFunction): void => {
    void fn(req, res).catch((err: unknown) => {
      handleGrpcError(err, req, res);
    });
  };
}

export function createIdentityGatewayRouter(identityClient: IdentityGrpcClient): Router {
  const router = Router();

  router.post(
    "/auth/signup",
    asyncRoute(async (req, res) => {
      const data = await identityClient.signup(req.body, getCallContext(req));
      res.status(HttpStatus.CREATED).json({
        success: true,
        message: "Account registered successfully. Please verify the OTP sent to your email.",
        data,
      });
    }),
  );

  router.post(
    "/auth/login",
    asyncRoute(async (req, res) => {
      const data = await identityClient.login(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Login successful",
        data,
      });
    }),
  );

  router.post(
    "/auth/otp/verify",
    asyncRoute(async (req, res) => {
      const result = await identityClient.verifyOtp(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json(result);
    }),
  );

  router.post(
    "/auth/otp/resend",
    asyncRoute(async (req, res) => {
      const result = await identityClient.resendOtp(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json(result);
    }),
  );

  router.post(
    "/auth/forgot-password",
    asyncRoute(async (req, res) => {
      const result = await identityClient.forgotPassword(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json(result);
    }),
  );

  router.post(
    "/auth/reset-password",
    asyncRoute(async (req, res) => {
      const result = await identityClient.resetPassword(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json(result);
    }),
  );

  router.post(
    "/admin/auth/login",
    asyncRoute(async (req, res) => {
      const data = await identityClient.adminLogin(req.body, getCallContext(req));
      res.status(HttpStatus.OK).json({
        success: true,
        message: "Admin authenticated via Keycloak",
        data,
      });
    }),
  );

  router.get(
    "/admin/users",
    asyncRoute(async (req, res) => {
      const result = await identityClient.listUsers(
        {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 10,
          role: typeof req.query.role === "string" && req.query.role ? req.query.role : undefined,
          search:
            typeof req.query.search === "string" && req.query.search ? req.query.search : undefined,
          isEmailVerified: parseOptionalBool(req.query.isEmailVerified),
          isActive: parseOptionalBool(req.query.isActive),
        },
        getCallContext(req),
      );

      res.status(HttpStatus.OK).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    }),
  );

  return router;
}
