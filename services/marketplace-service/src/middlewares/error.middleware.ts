import type { NextFunction, Request, Response } from "express";
import { MulterError } from "multer";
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

  if (err instanceof MulterError) {
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      error: {
        code: "UPLOAD_ERROR",
        message: err.code === "LIMIT_FILE_SIZE" ? "File size cannot exceed 5 MB" : err.message,
      },
      requestId,
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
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
