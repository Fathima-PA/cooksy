import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger";
import { HttpStatus } from "../enums/http-status.enum";
import { AppError } from "../errors/app-error";

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.header("x-request-id");

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    logger.warn("Validation error", { requestId, path: req.originalUrl, details });

    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request payload",
        details,
      },
      requestId,
    });
    return;
  }

  if (err instanceof AppError) {
    logger.warn(err.message, {
      requestId,
      code: err.code,
      statusCode: err.statusCode,
      path: req.originalUrl,
    });

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
      requestId,
    });
    return;
  }

  const unexpected = err instanceof Error ? err : new Error(String(err));
  logger.error("Unhandled server error", {
    requestId,
    path: req.originalUrl,
    message: unexpected.message,
    stack: unexpected.stack,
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
