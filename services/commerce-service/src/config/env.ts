import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export interface CommerceConfig {
  port: number;
  grpcPort: number;
  nodeEnv: string;
  logLevel: string;
  jwtAccessSecret: string;
  marketplaceGrpcUrl: string;
  inventoryGrpcUrl: string;
}

export const env: CommerceConfig = {
  port: Number(process.env.PORT) || 4004,
  grpcPort: Number(process.env.GRPC_PORT) || 50064,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  jwtAccessSecret: requireEnv("JWT_ACCESS_SECRET"),
  marketplaceGrpcUrl: process.env.MARKETPLACE_GRPC_URL ?? "127.0.0.1:50062",
  inventoryGrpcUrl: process.env.INVENTORY_GRPC_URL ?? "127.0.0.1:50063",
};
