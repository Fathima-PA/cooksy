import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { createProxyMiddleware } from "http-proxy-middleware";
import { env } from "./config/env";
import { HttpStatus } from "./enums/http-status.enum";
import { CommerceGrpcClient } from "./grpc/commerce.grpc.client";
import { IdentityGrpcClient } from "./grpc/identity.grpc.client";
import { InventoryGrpcClient } from "./grpc/inventory.grpc.client";
import { MarketplaceGrpcClient } from "./grpc/marketplace.grpc.client";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { createCommerceGatewayRouter } from "./routes/commerce.routes";
import { createIdentityGatewayRouter } from "./routes/identity.routes";
import { createInventoryGatewayRouter } from "./routes/inventory.routes";
import { createMarketplaceGatewayRouter } from "./routes/marketplace.routes";

export class GatewayApp {
  private readonly app: Application;
  private readonly identityGrpcClient: IdentityGrpcClient;
  private readonly marketplaceGrpcClient: MarketplaceGrpcClient;
  private readonly inventoryGrpcClient: InventoryGrpcClient;
  private readonly commerceGrpcClient: CommerceGrpcClient;

  constructor() {
    this.app = express();
    this.identityGrpcClient = new IdentityGrpcClient(env.identityGrpcUrl);
    this.marketplaceGrpcClient = new MarketplaceGrpcClient(env.marketplaceGrpcUrl);
    this.inventoryGrpcClient = new InventoryGrpcClient(env.inventoryGrpcUrl);
    this.commerceGrpcClient = new CommerceGrpcClient(env.commerceGrpcUrl);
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
    this.app.use(requestIdMiddleware);

    // Multipart upload & static image proxy to marketplace-service HTTP (must stay before express.json)
    this.app.use(
      createProxyMiddleware<Request, Response>({
        target: env.marketplaceServiceUrl,
        changeOrigin: true,
        pathFilter: ["/api/v1/uploads", "/uploads"],
      }),
    );

    this.app.use(express.json());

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
          {
            service: "marketplace-service",
            protocol: "grpc+http-uploads",
            target: env.marketplaceGrpcUrl,
            prefixes: [
              "/api/v1/shops",
              "/api/v1/categories",
              "/api/v1/products",
              "/api/v1/uploads",
            ],
          },
          {
            service: "inventory-service",
            protocol: "grpc",
            target: env.inventoryGrpcUrl,
            prefixes: ["/api/v1/inventory"],
          },
          {
            service: "commerce-service",
            protocol: "grpc",
            target: env.commerceGrpcUrl,
            prefixes: ["/api/v1/cart", "/api/v1/wishlist"],
          },
        ],
        timestamp: new Date().toISOString(),
      });
    });

    this.app.use("/api/v1", createIdentityGatewayRouter(this.identityGrpcClient));
    this.app.use("/api/v1", createMarketplaceGatewayRouter(this.marketplaceGrpcClient));
    this.app.use("/api/v1/inventory", createInventoryGatewayRouter(this.inventoryGrpcClient));
    this.app.use("/api/v1", createCommerceGatewayRouter(this.commerceGrpcClient));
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
