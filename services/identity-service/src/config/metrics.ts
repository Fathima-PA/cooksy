import type { NextFunction, Request, Response } from "express";
import client from "prom-client";

export class MetricsService {
  private readonly registry: client.Registry;
  private readonly httpRequestsTotal: client.Counter<"method" | "route" | "status_code">;
  private readonly httpRequestDurationSeconds: client.Histogram<"method" | "route" | "status_code">;

  constructor(serviceName: string) {
    this.registry = new client.Registry();
    this.registry.setDefaultLabels({ service: serviceName });
    client.collectDefaultMetrics({ register: this.registry });

    this.httpRequestsTotal = new client.Counter({
      name: "http_requests_total",
      help: "Total number of HTTP requests",
      labelNames: ["method", "route", "status_code"],
      registers: [this.registry],
    });

    this.httpRequestDurationSeconds = new client.Histogram({
      name: "http_request_duration_seconds",
      help: "Duration of HTTP requests in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.005, 0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
      registers: [this.registry],
    });
  }

  public readonly trackRequest = (req: Request, res: Response, next: NextFunction): void => {
    if (req.path === "/metrics") {
      next();
      return;
    }

    const start = process.hrtime.bigint();

    res.on("finish", () => {
      const durationSeconds = Number(process.hrtime.bigint() - start) / 1e9;
      const routeObj = req.route as { path?: unknown } | undefined;
      const routePath =
        routeObj && typeof routeObj.path === "string" ? `${req.baseUrl}${routeObj.path}` : req.path;

      const labels = {
        method: req.method,
        route: routePath,
        status_code: String(res.statusCode),
      };

      this.httpRequestsTotal.inc(labels);
      this.httpRequestDurationSeconds.observe(labels, durationSeconds);
    });

    next();
  };

  public readonly getMetricsHandler = async (_req: Request, res: Response): Promise<void> => {
    res.set("Content-Type", this.registry.contentType);
    res.end(await this.registry.metrics());
  };
}
