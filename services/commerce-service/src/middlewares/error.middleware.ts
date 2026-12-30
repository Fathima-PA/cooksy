import type { NextFunction, Request, Response } from "express";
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

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message },
      requestId,
    });
    return;
  }

  const unexpected = err instanceof Error ? err : new Error(String(err));
  logger.error("Unhandled server error", {
    requestId,
    path: req.originalUrl,
    message: unexpected.message,
  });

  res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
    success: false,
    error: { code: "INTERNAL_SERVER_ERROR", message: "Something went wrong on our side" },
    requestId,
  });
}
