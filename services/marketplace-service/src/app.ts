import path from "node:path";
import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { MetricsService } from "./config/metrics";
import { HttpStatus } from "./enums/http-status.enum";
import { errorMiddleware } from "./middlewares/error.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { PrismaProductRepository } from "./modules/product/prisma-product.repository";
import { PrismaProductSearchService } from "./modules/product/product-search.service";
import { ProductService } from "./modules/product/product.service";
import { PrismaShopRepository } from "./modules/shop/prisma-shop.repository";
import { ShopService } from "./modules/shop/shop.service";
import { createUploadRouter } from "./routes/upload.routes";
import { LocalDiskStorageService } from "./utils/storage.service";
import { type ITokenVerifier, TokenVerifier } from "./utils/token-verifier";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;
  private readonly database: Database;
  private shopService!: ShopService;
  private productService!: ProductService;
  private tokenVerifier!: ITokenVerifier;

  constructor(database: Database) {
    this.app = express();
    this.database = database;
    this.metricsService = new MetricsService("marketplace-service");
    this.configureMiddlewares();
    this.configureServicesAndRoutes();
    this.configureErrorHandling();
  }

  private configureMiddlewares(): void {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(requestIdMiddleware);
    this.app.use(this.metricsService.trackRequest);
    this.app.use("/uploads", express.static(path.resolve(process.cwd(), env.uploadDir)));
  }

  private configureServicesAndRoutes(): void {
    this.app.get("/health", async (_req: Request, res: Response) => {
      const dbHealthy = await this.database.isHealthy();
      const statusCode = dbHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;

      res.status(statusCode).json({
        success: dbHealthy,
        service: "marketplace-service",
        status: dbHealthy ? "ok" : "degraded",
        database: dbHealthy ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
      });
    });

    this.app.get("/metrics", this.metricsService.getMetricsHandler);

    const prismaClient = this.database.getClient();
    this.tokenVerifier = new TokenVerifier();

    // Shop module
    const shopRepository = new PrismaShopRepository(prismaClient);
    this.shopService = new ShopService(shopRepository, logger);

    // Product & Search module
    const productRepository = new PrismaProductRepository(prismaClient);
    const searchService = new PrismaProductSearchService(productRepository);
    this.productService = new ProductService(
      productRepository,
      searchService,
      this.shopService,
      logger,
    );

    // File Upload HTTP route (multipart/form-data -> LocalDiskStorageService)
    const storageService = new LocalDiskStorageService();
    this.app.use("/api/v1/uploads", createUploadRouter(storageService, this.tokenVerifier));
  }

  private configureErrorHandling(): void {
    this.app.use(errorMiddleware);
  }

  public getInstance(): Application {
    return this.app;
  }

  public getShopService(): ShopService {
    return this.shopService;
  }

  public getProductService(): ProductService {
    return this.productService;
  }

  public getTokenVerifier(): ITokenVerifier {
    return this.tokenVerifier;
  }
}
