import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { MetricsService } from "./config/metrics";
import { HttpStatus } from "./enums/http-status.enum";
import { errorMiddleware } from "./middlewares/error.middleware";
import { createKeycloakAdminMiddleware } from "./middlewares/keycloak-admin.middleware";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";
import { AdminController } from "./modules/admin/admin.controller";
import { createAdminRouter } from "./modules/admin/admin.routes";
import { AdminService } from "./modules/admin/admin.service";
import { PrismaAdminRepository } from "./modules/admin/prisma-admin.repository";
import { AuthController } from "./modules/auth/auth.controller";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { AuthService } from "./modules/auth/auth.service";
import { PrismaAuthRepository } from "./modules/auth/prisma-auth.repository";
import { PrismaOtpRepository } from "./modules/auth/prisma-otp.repository";
import { type IKeycloakAuthService, KeycloakAuthService } from "./utils/keycloak-auth.service";
import { LocalAdminAuthService } from "./utils/local-admin-auth.service";
import { CryptoOtpManager } from "./utils/otp-manager";
import {
  CompositeOtpSender,
  DevConsoleOtpSender,
  type IOtpSender,
  SmtpOtpSender,
} from "./utils/otp-sender";
import { BcryptPasswordHasher } from "./utils/password-hasher";
import { JwtTokenManager } from "./utils/token-manager";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;
  private readonly database: Database;
  private authService!: AuthService;
  private adminService!: AdminService;
  private keycloakAuthService!: IKeycloakAuthService;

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
      const statusCode = dbHealthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;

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
    const passwordHasher = new BcryptPasswordHasher();

    // Auth module
    const authRepository = new PrismaAuthRepository(prismaClient);
    const otpRepository = new PrismaOtpRepository(prismaClient);
    const otpSenders: IOtpSender[] = [new DevConsoleOtpSender(logger)];
    if (env.smtpEnabled) {
      otpSenders.push(new SmtpOtpSender(logger));
    }

    this.authService = new AuthService(
      authRepository,
      otpRepository,
      passwordHasher,
      new JwtTokenManager(),
      new CryptoOtpManager(),
      new CompositeOtpSender(otpSenders),
      logger,
    );
    const authController = new AuthController(this.authService);
    this.app.use("/api/v1/auth", createAuthRouter(authController));

    // Admin module (Keycloak OIDC + JWKS or local HS256 JWT when ADMIN_AUTH_MODE=local)
    const adminRepository = new PrismaAdminRepository(prismaClient);
    this.keycloakAuthService =
      env.adminAuthMode === "local"
        ? new LocalAdminAuthService(prismaClient, passwordHasher)
        : new KeycloakAuthService();
    logger.info(`Admin auth mode initialized: ${env.adminAuthMode}`);
    this.adminService = new AdminService(adminRepository, this.keycloakAuthService, logger);
    const adminController = new AdminController(this.adminService);
    const requireKeycloakAdmin = createKeycloakAdminMiddleware(this.keycloakAuthService);
    this.app.use("/api/v1/admin", createAdminRouter(adminController, requireKeycloakAdmin));
  }

  private configureErrorHandling(): void {
    this.app.use(errorMiddleware);
  }

  public getInstance(): Application {
    return this.app;
  }

  public getAuthService(): AuthService {
    return this.authService;
  }

  public getAdminService(): AdminService {
    return this.adminService;
  }

  public getKeycloakAuthService(): IKeycloakAuthService {
    return this.keycloakAuthService;
  }
}
