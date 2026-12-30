import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";

export interface UserClaims {
  userId: string;
  email: string;
  role: string;
}

export interface ITokenVerifier {
  verifyUserWithRole(authHeader: string | undefined, expectedRole: string): UserClaims;
}

interface RawUserJwtPayload {
  sub?: string;
  email?: string;
  role?: string;
}

export class TokenVerifier implements ITokenVerifier {
  public verifyUserWithRole(authHeader: string | undefined, expectedRole: string): UserClaims {
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing or invalid Authorization Bearer token");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Bearer token cannot be empty");
    }

    try {
      const decoded = jwt.verify(token, env.jwtAccessSecret) as RawUserJwtPayload;
      if (!decoded.sub || !decoded.role) {
        throw new UnauthorizedError("Invalid access token");
      }
      if (decoded.role !== expectedRole) {
        throw new ForbiddenError(`Only ${expectedRole} accounts can perform this action`);
      }
      return {
        userId: decoded.sub,
        email: decoded.email ?? "",
        role: decoded.role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
        throw error;
      }
      throw new UnauthorizedError("Invalid or expired access token");
    }
  }
}
