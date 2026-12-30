import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { MetricsService } from "./config/metrics";
import { HttpStatus } from "./enums/http-status.enum";
import { InventoryGrpcClient } from "./grpc/inventory.grpc.client";
import { MarketplaceGrpcClient } from "./grpc/marketplace.grpc.client";
import { errorMiddleware } from "./middlewares/error.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { CartService } from "./modules/cart/cart.service";
import { PrismaCartRepository } from "./modules/cart/prisma-cart.repository";
import { PrismaWishlistRepository } from "./modules/wishlist/prisma-wishlist.repository";
import { WishlistService } from "./modules/wishlist/wishlist.service";
import { type ITokenVerifier, TokenVerifier } from "./utils/token-verifier";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;
  private readonly database: Database;
  private readonly cartService: CartService;
  private readonly wishlistService: WishlistService;
  private readonly tokenVerifier: ITokenVerifier;

  constructor(database: Database) {
    this.app = express();
    this.database = database;
    this.metricsService = new MetricsService("commerce-service");
    this.tokenVerifier = new TokenVerifier();

    const prisma = this.database.getClient();
    const marketplaceClient = new MarketplaceGrpcClient(env.marketplaceGrpcUrl);
    const inventoryClient = new InventoryGrpcClient(env.inventoryGrpcUrl);

    this.cartService = new CartService(
      new PrismaCartRepository(prisma),
      marketplaceClient,
      inventoryClient,
      logger,
    );
    this.wishlistService = new WishlistService(
      new PrismaWishlistRepository(prisma),
      marketplaceClient,
      inventoryClient,
      logger,
    );

    this.configureMiddlewares();
    this.configureRoutes();
    this.configureErrorHandling();
  }

  private configureMiddlewares(): void {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(requestIdMiddleware);
    this.app.use(this.metricsService.trackRequest);
  }

  private configureRoutes(): void {
    this.app.get("/health", async (_req: Request, res: Response) => {
      const dbHealthy = await this.database.isHealthy();
      const statusCode = dbHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
      res.status(statusCode).json({
        success: dbHealthy,
        service: "commerce-service",
        status: dbHealthy ? "ok" : "degraded",
        database: dbHealthy ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
      });
    });

    this.app.get("/metrics", this.metricsService.getMetricsHandler);
  }

  private configureErrorHandling(): void {
    this.app.use(errorMiddleware);
  }

  public getInstance(): Application {
    return this.app;
  }

  public getCartService(): CartService {
    return this.cartService;
  }

  public getWishlistService(): WishlistService {
    return this.wishlistService;
  }

  public getTokenVerifier(): ITokenVerifier {
    return this.tokenVerifier;
  }
}
