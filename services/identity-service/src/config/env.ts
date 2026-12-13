import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  cloudWatchEnabled: boolean;
  cloudWatchLogGroup: string;
  awsRegion: string;
}

export const env: AppConfig = {
  port: Number(process.env.PORT) || 4001,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  cloudWatchEnabled: process.env.CLOUDWATCH_ENABLED === "true",
  cloudWatchLogGroup: process.env.CLOUDWATCH_LOG_GROUP ?? "/cooksy/identity-service",
  awsRegion: process.env.AWS_REGION ?? "ap-south-1",
};
