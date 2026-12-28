import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { env } from "./config/env";
import { HttpStatus } from "./enums/http-status.enum";
import { IdentityGrpcClient } from "./grpc/identity.grpc.client";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { createIdentityGatewayRouter } from "./routes/identity.routes";

export class GatewayApp {
  private readonly app: Application;
  private readonly identityGrpcClient: IdentityGrpcClient;

  constructor() {
    this.app = express();
    this.identityGrpcClient = new IdentityGrpcClient(env.identityGrpcUrl);
    this.configureMiddlewares();
    this.configureRoutes();
    this.configureNotFound();
  }

  private configureMiddlewares(): void {
    this.app.use(
      cors({
        origin: env.corsOrigin,
        credentials: true,
      }),
    );
    this.app.use(express.json());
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
        upstreams: [
          {
            service: "identity-service",
            protocol: "grpc",
            target: env.identityGrpcUrl,
            prefixes: ["/api/v1/auth", "/api/v1/admin"],
          },
        ],
        timestamp: new Date().toISOString(),
      });
    });

    this.app.use("/api/v1", createIdentityGatewayRouter(this.identityGrpcClient));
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
