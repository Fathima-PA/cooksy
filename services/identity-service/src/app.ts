import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import type { Database } from "./config/database";
import { MetricsService } from "./config/metrics";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";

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
  }

  public getInstance(): Application {
    return this.app;
  }
}
