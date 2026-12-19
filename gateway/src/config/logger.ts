import winston from "winston";
import { env } from "./env";

export const logger = winston.createLogger({
  level: env.logLevel,
  defaultMeta: { service: "api-gateway" },
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaText = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
          return `${String(timestamp)} [api-gateway] ${level}: ${String(message)}${metaText}`;
        }),
      ),
    }),
  ],
});
