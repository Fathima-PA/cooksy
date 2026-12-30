import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export interface InventoryConfig {
  port: number;
  grpcPort: number;
  nodeEnv: string;
  logLevel: string;
  jwtAccessSecret: string;
  adminAuthMode: "local" | "keycloak";
  keycloakBaseUrl: string;
  keycloakRealm: string;
  marketplaceGrpcUrl: string;
}

export const env: InventoryConfig = {
  port: Number(process.env.PORT) || 4003,
  grpcPort: Number(process.env.GRPC_PORT) || 50063,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  jwtAccessSecret: requireEnv("JWT_ACCESS_SECRET"),
  adminAuthMode: process.env.ADMIN_AUTH_MODE === "local" ? "local" : "keycloak",
  keycloakBaseUrl: process.env.KEYCLOAK_BASE_URL ?? "http://localhost:8080",
  keycloakRealm: process.env.KEYCLOAK_REALM ?? "cooksy",
  marketplaceGrpcUrl: process.env.MARKETPLACE_GRPC_URL ?? "127.0.0.1:50062",
};
