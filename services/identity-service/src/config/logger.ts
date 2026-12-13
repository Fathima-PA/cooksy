import winston from "winston";
import WinstonCloudWatch from "winston-cloudwatch";
import { env } from "./env";

export interface ILogger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

export class AppLogger implements ILogger {
  private readonly logger: winston.Logger;

  constructor(serviceName: string) {
    const transports: winston.transport[] = [
      new winston.transports.Console({
        format:
          env.nodeEnv === "production"
            ? winston.format.json()
            : winston.format.combine(
                winston.format.colorize(),
                winston.format.timestamp(),
                winston.format.printf(({ timestamp, level, message, ...meta }) => {
                  const metaText = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
                  return `${String(timestamp)} [${serviceName}] ${level}: ${String(message)}${metaText}`;
                }),
              ),
      }),
    ];

    if (env.cloudWatchEnabled) {
      transports.push(
        new WinstonCloudWatch({
          logGroupName: env.cloudWatchLogGroup,
          logStreamName: `${serviceName}-${env.nodeEnv}-${new Date().toISOString().slice(0, 10)}`,
          awsRegion: env.awsRegion,
          jsonMessage: true,
          retentionInDays: 14,
        }),
      );
    }

    this.logger = winston.createLogger({
      level: env.logLevel,
      defaultMeta: { service: serviceName },
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json(),
      ),
      transports,
    });
  }

  public info(message: string, meta?: Record<string, unknown>): void {
    this.logger.info(message, meta);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.logger.warn(message, meta);
  }

  public error(message: string, meta?: Record<string, unknown>): void {
    this.logger.error(message, meta);
  }

  public debug(message: string, meta?: Record<string, unknown>): void {
    this.logger.debug(message, meta);
  }
}

export const logger = new AppLogger("identity-service");
