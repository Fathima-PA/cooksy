import dotenv from "dotenv";

dotenv.config();

export interface GatewayConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  corsOrigin: string;
  identityServiceUrl: string;
  identityGrpcUrl: string;
}

export const env: GatewayConfig = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  identityServiceUrl: process.env.IDENTITY_SERVICE_URL ?? "http://localhost:4001",
  identityGrpcUrl: process.env.IDENTITY_GRPC_URL ?? "localhost:50061",
};
