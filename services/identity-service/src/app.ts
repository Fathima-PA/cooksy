import cors from "cors";
import express, { type Application, type Request, type Response } from "express";

export class App {
  private readonly app: Application;

  constructor() {
    this.app = express();
    this.configureMiddlewares();
    this.configureRoutes();
  }

  private configureMiddlewares(): void {
    this.app.use(cors());
    this.app.use(express.json());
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
  }

  public getInstance(): Application {
    return this.app;
  }
}
