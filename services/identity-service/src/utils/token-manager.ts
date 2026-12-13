import { createHash } from "node:crypto";
import type { RoleName } from "@prisma/client";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UnauthorizedError } from "../errors/app-error";

export interface TokenPayload {
  sub: string;
  email: string;
  role: RoleName;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export interface ITokenManager {
  generateTokens(payload: TokenPayload): AuthTokens;
  verifyAccessToken(token: string): TokenPayload;
  verifyRefreshToken(token: string): TokenPayload;
  hashToken(token: string): string;
}

export class JwtTokenManager implements ITokenManager {
  public generateTokens(payload: TokenPayload): AuthTokens {
    const accessToken = jwt.sign(payload, env.jwtAccessSecret, {
      expiresIn: env.jwtAccessTtlSeconds,
    });

    const refreshToken = jwt.sign(payload, env.jwtRefreshSecret, {
      expiresIn: env.jwtRefreshTtlSeconds,
    });

    const refreshExpiresAt = new Date(Date.now() + env.jwtRefreshTtlSeconds * 1000);

    return { accessToken, refreshToken, refreshExpiresAt };
  }

  public verifyAccessToken(token: string): TokenPayload {
    try {
      return jwt.verify(token, env.jwtAccessSecret) as TokenPayload;
    } catch {
      throw new UnauthorizedError("Invalid or expired access token");
    }
  }

  public verifyRefreshToken(token: string): TokenPayload {
    try {
      return jwt.verify(token, env.jwtRefreshSecret) as TokenPayload;
    } catch {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }
  }

  public hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
