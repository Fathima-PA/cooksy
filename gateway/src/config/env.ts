import dotenv from "dotenv";

dotenv.config();

export interface GatewayConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  corsOrigin: string;
  identityServiceUrl: string;
  identityGrpcUrl: string;
  marketplaceServiceUrl: string;
  marketplaceGrpcUrl: string;
  inventoryGrpcUrl: string;
  commerceGrpcUrl: string;
}

export const env: GatewayConfig = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  identityServiceUrl: process.env.IDENTITY_SERVICE_URL ?? "http://127.0.0.1:4001",
  identityGrpcUrl: process.env.IDENTITY_GRPC_URL ?? "127.0.0.1:50061",
  marketplaceServiceUrl: process.env.MARKETPLACE_SERVICE_URL ?? "http://127.0.0.1:4002",
  marketplaceGrpcUrl: process.env.MARKETPLACE_GRPC_URL ?? "127.0.0.1:50062",
  inventoryGrpcUrl: process.env.INVENTORY_GRPC_URL ?? "127.0.0.1:50063",
  commerceGrpcUrl: process.env.COMMERCE_GRPC_URL ?? "127.0.0.1:50064",
};
