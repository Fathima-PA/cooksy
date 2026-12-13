import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { logger } from "./config/logger";
import { MetricsService } from "./config/metrics";
import { errorMiddleware } from "./middlewares/error.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { AuthController } from "./modules/auth/auth.controller";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { AuthService } from "./modules/auth/auth.service";
import { PrismaAuthRepository } from "./modules/auth/prisma-auth.repository";
import { PrismaOtpRepository } from "./modules/auth/prisma-otp.repository";
import { CryptoOtpManager } from "./utils/otp-manager";
import { DevConsoleOtpSender } from "./utils/otp-sender";
import { BcryptPasswordHasher } from "./utils/password-hasher";
import { JwtTokenManager } from "./utils/token-manager";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;
  private readonly database: Database;

  constructor(database: Database) {
    this.app = express();
    this.database = database;
    this.metricsService = new MetricsService("identity-service");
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
      const statusCode = dbHealthy ? 200 : 503;

      res.status(statusCode).json({
        success: dbHealthy,
        service: "identity-service",
        status: dbHealthy ? "ok" : "degraded",
        database: dbHealthy ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
      });
    });

    this.app.get("/metrics", this.metricsService.getMetricsHandler);

    const prismaClient = this.database.getClient();
    const authRepository = new PrismaAuthRepository(prismaClient);
    const otpRepository = new PrismaOtpRepository(prismaClient);
    const passwordHasher = new BcryptPasswordHasher();
    const tokenManager = new JwtTokenManager();
    const otpManager = new CryptoOtpManager();
    const otpSender = new DevConsoleOtpSender(logger);

    const authService = new AuthService(
      authRepository,
      otpRepository,
      passwordHasher,
      tokenManager,
      otpManager,
      otpSender,
      logger,
    );
    const authController = new AuthController(authService);

    this.app.use("/api/v1/auth", createAuthRouter(authController));
  }

  private configureErrorHandling(): void {
    this.app.use(errorMiddleware);
  }

  public getInstance(): Application {
    return this.app;
  }
}
