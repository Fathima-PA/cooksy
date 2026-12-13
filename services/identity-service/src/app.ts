import cors from "cors";
import express, { type Application, type Request, type Response } from "express";
import { MetricsService } from "./config/metrics";
import { requestIdMiddleware } from "./middlewares/request-id.middleware";

export class App {
  private readonly app: Application;
  private readonly metricsService: MetricsService;

  constructor() {
    this.app = express();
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
    this.app.get("/health", (_req: Request, res: Response) => {
      res.status(200).json({
        success: true,
        service: "identity-service",
        status: "ok",
        timestamp: new Date().toISOString(),
      });
    });

    this.app.get("/metrics", this.metricsService.getMetricsHandler);
  }

  public getInstance(): Application {
    return this.app;
  }
}
