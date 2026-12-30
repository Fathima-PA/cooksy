import winston from "winston";
import { env } from "./env";

export interface ILogger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

const winstonLogger = winston.createLogger({
  level: env.logLevel,
  defaultMeta: { service: "marketplace-service" },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      return `${timestamp} [marketplace-service] ${level}: ${message} ${JSON.stringify(meta)}`;
    }),
  ),
  transports: [new winston.transports.Console()],
});

export const logger: ILogger = {
  info: (message, meta) => winstonLogger.info(message, meta),
  warn: (message, meta) => winstonLogger.warn(message, meta),
  error: (message, meta) => winstonLogger.error(message, meta),
};
