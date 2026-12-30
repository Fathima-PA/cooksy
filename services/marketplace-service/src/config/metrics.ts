import type { NextFunction, Request, Response } from "express";
import client from "prom-client";

export class MetricsService {
  private readonly registry: client.Registry;
  private readonly httpRequestsTotal: client.Counter<string>;
  private readonly httpRequestDurationSeconds: client.Histogram<string>;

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
      help: "HTTP request duration in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
      registers: [this.registry],
    });
  }

  public readonly trackRequest = (req: Request, res: Response, next: NextFunction): void => {
    const startTime = process.hrtime.bigint();
    res.on("finish", () => {
      const elapsedNs = Number(process.hrtime.bigint() - startTime);
      const durationSec = elapsedNs / 1e9;
      const route = req.route?.path ? String(req.route.path) : req.path;
      const labels = {
        method: req.method,
        route,
        status_code: String(res.statusCode),
      };
      this.httpRequestsTotal.inc(labels);
      this.httpRequestDurationSeconds.observe(labels, durationSec);
    });
    next();
  };

  public readonly getMetricsHandler = async (_req: Request, res: Response): Promise<void> => {
    res.set("Content-Type", this.registry.contentType);
    res.end(await this.registry.metrics());
  };
}
