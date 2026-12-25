import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { type Options, createProxyMiddleware } from "http-proxy-middleware";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { PROXY_ROUTES, type ServiceProxyRoute } from "./config/proxy-routes";
import { HttpStatus } from "./enums/http-status.enum";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";

export class GatewayApp {
  private readonly app: Application;

  constructor() {
    this.app = express();
    this.configureMiddlewares();
    this.configureRoutes();
    this.configureProxies();
    this.configureNotFound();
  }

  private configureMiddlewares(): void {
    this.app.use(
      cors({
        origin: env.corsOrigin,
        credentials: true,
      }),
    );
    this.app.use(requestIdMiddleware);

    const apiLimiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 200,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: "TOO_MANY_REQUESTS",
          message: "Too many requests from this IP, please try again later.",
        },
      },
    });

    this.app.use("/api/v1", apiLimiter);
  }

  private configureRoutes(): void {
    this.app.get("/health", (_req: Request, res: Response) => {
      res.status(HttpStatus.OK).json({
        success: true,
        service: "api-gateway",
        status: "ok",
        routes: PROXY_ROUTES.map((r) => ({
          service: r.serviceName,
          prefixes: r.prefixes,
          target: r.targetUrl,
        })),
        timestamp: new Date().toISOString(),
      });
    });
  }

  private configureProxies(): void {
    for (const route of PROXY_ROUTES) {
      this.app.use(this.buildProxyMiddleware(route));
    }
  }

  private buildProxyMiddleware(route: ServiceProxyRoute) {
    const options: Options<Request, Response> = {
      target: route.targetUrl,
      changeOrigin: true,
      pathFilter: (pathname: string) =>
        route.prefixes.some((prefix) => pathname.startsWith(prefix)),
      on: {
        error: (err, req, res) => {
          const requestId = req.headers["x-request-id"];
          logger.error("Upstream service unreachable", {
            requestId,
            service: route.serviceName,
            target: route.targetUrl,
            message: err.message,
          });

          if ("status" in res && typeof res.status === "function" && !res.headersSent) {
            res.status(HttpStatus.BAD_GATEWAY).json({
              success: false,
              error: {
                code: "BAD_GATEWAY",
                message: `${route.serviceName} is currently unavailable`,
              },
              requestId,
            });
          }
        },
      },
    };

    return createProxyMiddleware<Request, Response>(options);
  }

  private configureNotFound(): void {
    this.app.use((req: Request, res: Response) => {
      res.status(HttpStatus.NOT_FOUND).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: `Route ${req.method} ${req.originalUrl} not found on API Gateway`,
        },
        requestId: req.headers["x-request-id"],
      });
    });
  }

  public getInstance(): Application {
    return this.app;
  }
}
