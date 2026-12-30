import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";

export interface GrpcCallContext {
  requestId?: string;
  authHeader?: string;
}

export type RawGrpcClient = grpc.Client & Record<string, (...args: unknown[]) => void>;

const DEFAULT_DEADLINE_MS = 15_000;

export function loadGrpcObject(protoFileName: string): Record<string, unknown> {
  const protoPath = path.resolve(__dirname, "../../../proto", protoFileName);
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  return grpc.loadPackageDefinition(packageDefinition) as unknown as Record<string, unknown>;
}

export function invokeGrpcUnary<TReq, TRes>(
  client: RawGrpcClient,
  methodName: string,
  request: TReq,
  ctx: GrpcCallContext,
): Promise<TRes> {
  const metadata = new grpc.Metadata();
  if (ctx.requestId) metadata.set("x-request-id", ctx.requestId);
  if (ctx.authHeader) metadata.set("authorization", ctx.authHeader);

  const options: grpc.CallOptions = {
    deadline: new Date(Date.now() + DEFAULT_DEADLINE_MS),
  };

  return new Promise<TRes>((resolve, reject) => {
    const rpcMethod = client[methodName];
    if (typeof rpcMethod !== "function") {
      reject(new Error(`gRPC method ${methodName} is not registered`));
      return;
    }

    rpcMethod.call(
      client,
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

export function getCallContext(req: Request): GrpcCallContext {
  const requestIdHeader = req.headers["x-request-id"];
  const requestId = typeof requestIdHeader === "string" ? requestIdHeader : undefined;
  const authHeader = req.header("authorization");
  return { requestId, authHeader };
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

export function handleGrpcRouteError(
  err: unknown,
  serviceName: string,
  req: Request,
  res: Response,
): void {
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
          : `${serviceName.toUpperCase()}_ERROR`;

    const message =
      statusCode === HttpStatus.BAD_GATEWAY
        ? `${serviceName} is currently unavailable`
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
      logger.error("gRPC upstream error", {
        requestId,
        serviceName,
        statusCode,
        errorCode,
        message,
      });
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
    serviceName,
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

export function asyncGrpcRoute(
  serviceName: string,
  fn: (req: Request, res: Response) => Promise<void>,
) {
  return (req: Request, res: Response, _next: NextFunction): void => {
    void fn(req, res).catch((err: unknown) => {
      handleGrpcRouteError(err, serviceName, req, res);
    });
  };
}
