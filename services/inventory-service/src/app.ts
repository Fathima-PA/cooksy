import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { MetricsService } from "./config/metrics";
import { HttpStatus } from "./enums/http-status.enum";
import { MarketplaceGrpcClient } from "./grpc/marketplace.grpc.client";
import { errorMiddleware } from "./middlewares/error.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { InventoryService } from "./modules/inventory/inventory.service";
import { PrismaInventoryRepository } from "./modules/inventory/prisma-inventory.repository";
import { type ITokenVerifier, TokenVerifier } from "./utils/token-verifier";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;
  private readonly database: Database;
  private readonly inventoryService: InventoryService;
  private readonly tokenVerifier: ITokenVerifier;

  constructor(database: Database) {
    this.app = express();
    this.database = database;
    this.metricsService = new MetricsService("inventory-service");
    this.tokenVerifier = new TokenVerifier();

    const inventoryRepository = new PrismaInventoryRepository(this.database.getClient());
    const marketplaceClient = new MarketplaceGrpcClient(env.marketplaceGrpcUrl);
    this.inventoryService = new InventoryService(inventoryRepository, marketplaceClient, logger);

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
        service: "inventory-service",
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

  public getInventoryService(): InventoryService {
    return this.inventoryService;
  }

  public getTokenVerifier(): ITokenVerifier {
    return this.tokenVerifier;
  }
}
