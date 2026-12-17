import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  logLevel: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessTtlSeconds: number;
  jwtRefreshTtlSeconds: number;
  otpExpiresSeconds: number;
  otpResendCooldownSeconds: number;
  keycloakBaseUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
  cloudWatchEnabled: boolean;
  cloudWatchLogGroup: string;
  awsRegion: string;
}

export const env: AppConfig = {
  port: Number(process.env.PORT) || 4001,
  nodeEnv: process.env.NODE_ENV ?? "development",
  logLevel: process.env.LOG_LEVEL ?? "info",
  jwtAccessSecret: requireEnv("JWT_ACCESS_SECRET"),
  jwtRefreshSecret: requireEnv("JWT_REFRESH_SECRET"),
  jwtAccessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS) || 900,
  jwtRefreshTtlSeconds: Number(process.env.JWT_REFRESH_TTL_SECONDS) || 604800,
  otpExpiresSeconds: Number(process.env.OTP_EXPIRES_SECONDS) || 600,
  otpResendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60,
  keycloakBaseUrl: process.env.KEYCLOAK_BASE_URL ?? "http://localhost:8080",
  keycloakRealm: process.env.KEYCLOAK_REALM ?? "cooksy",
  keycloakClientId: process.env.KEYCLOAK_CLIENT_ID ?? "cooksy-admin-client",
  cloudWatchEnabled: process.env.CLOUDWATCH_ENABLED === "true",
  cloudWatchLogGroup: process.env.CLOUDWATCH_LOG_GROUP ?? "/cooksy/identity-service",
  awsRegion: process.env.AWS_REGION ?? "ap-south-1",
};
