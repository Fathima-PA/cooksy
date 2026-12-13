import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.header("x-request-id");
  const requestId = incomingId && incomingId.trim().length > 0 ? incomingId : randomUUID();

  req.headers["x-request-id"] = requestId;
  res.setHeader("X-Request-Id", requestId);

  res.on("finish", () => {
    if (req.path !== "/metrics") {
      logger.info("HTTP request completed", {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
      });
    }
  });

  next();
}
