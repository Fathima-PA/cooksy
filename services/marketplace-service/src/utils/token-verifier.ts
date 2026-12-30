import jwt, { type JwtHeader, type SigningKeyCallback } from "jsonwebtoken";
import jwksRsa, { type JwksClient } from "jwks-rsa";
import { env } from "../config/env";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";

export interface UserClaims {
  userId: string;
  email: string;
  role: string;
}

export interface AdminClaims {
  sub: string;
  email: string;
  roles: string[];
}

export interface ITokenVerifier {
  verifyUserToken(authHeader?: string): UserClaims;
  verifyUserWithRole(authHeader: string | undefined, expectedRole: string): UserClaims;
  verifyAdminToken(authHeader?: string): Promise<AdminClaims>;
  verifyAnyAuthenticatedCaller(authHeader?: string): Promise<void>;
}

interface RawUserJwtPayload {
  sub?: string;
  email?: string;
  role?: string;
}

interface RawAdminJwtPayload {
  sub?: string;
  email?: string;
  preferred_username?: string;
  roles?: string[];
  realm_access?: { roles?: string[] };
}

export class TokenVerifier implements ITokenVerifier {
  private readonly keycloakIssuer: string;
  private readonly jwksClient: JwksClient;

  constructor() {
    this.keycloakIssuer = `${env.keycloakBaseUrl}/realms/${env.keycloakRealm}`;
    this.jwksClient = jwksRsa({
      jwksUri: `${this.keycloakIssuer}/protocol/openid-connect/certs`,
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }

  public verifyUserToken(authHeader?: string): UserClaims {
    const token = this.extractBearerToken(authHeader);

    try {
      const decoded = jwt.verify(token, env.jwtAccessSecret) as RawUserJwtPayload;
      if (!decoded.sub || !decoded.role) {
        throw new UnauthorizedError("Invalid access token");
      }
      return {
        userId: decoded.sub,
        email: decoded.email ?? "",
        role: decoded.role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError("Invalid or expired access token");
    }
  }

  public verifyUserWithRole(authHeader: string | undefined, expectedRole: string): UserClaims {
    const claims = this.verifyUserToken(authHeader);
    if (claims.role !== expectedRole) {
      throw new ForbiddenError(`Only ${expectedRole} accounts can perform this action`);
    }
    return claims;
  }

  public async verifyAdminToken(authHeader?: string): Promise<AdminClaims> {
    const token = this.extractBearerToken(authHeader);

    if (env.adminAuthMode === "local") {
      try {
        const decoded = jwt.verify(token, env.jwtAccessSecret, {
          issuer: "cooksy-local-admin",
        }) as RawAdminJwtPayload;
        const roles = decoded.roles ?? [];
        if (!roles.includes("ADMIN")) {
          throw new ForbiddenError("Admin role is required");
        }
        if (!decoded.sub) {
          throw new UnauthorizedError("Invalid admin token subject");
        }
        return {
          sub: decoded.sub,
          email: decoded.email ?? "",
          roles,
        };
      } catch (error) {
        if (error instanceof ForbiddenError) throw error;
        throw new UnauthorizedError("Invalid or expired admin token");
      }
    }

    const decoded = await this.verifyKeycloakSignature(token);
    const roles = decoded.realm_access?.roles ?? [];
    if (!roles.includes("ADMIN")) {
      throw new ForbiddenError("Admin role is required");
    }
    if (!decoded.sub) {
      throw new UnauthorizedError("Invalid Keycloak token subject");
    }
    return {
      sub: decoded.sub,
      email: decoded.email ?? decoded.preferred_username ?? "",
      roles,
    };
  }

  public async verifyAnyAuthenticatedCaller(authHeader?: string): Promise<void> {
    try {
      this.verifyUserToken(authHeader);
    } catch {
      await this.verifyAdminToken(authHeader);
    }
  }

  private extractBearerToken(authHeader?: string): string {
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Missing or invalid Authorization Bearer token");
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Bearer token cannot be empty");
    }
    return token;
  }

  private verifyKeycloakSignature(token: string): Promise<RawAdminJwtPayload> {
    const getSigningKey = (header: JwtHeader, callback: SigningKeyCallback): void => {
      if (!header.kid) {
        callback(new UnauthorizedError("Token header missing key ID"));
        return;
      }
      this.jwksClient.getSigningKey(header.kid, (err, key) => {
        if (err || !key) {
          callback(err ?? new UnauthorizedError("Unable to load signing key"));
          return;
        }
        callback(null, key.getPublicKey());
      });
    };

    return new Promise((resolve, reject) => {
      jwt.verify(
        token,
        getSigningKey,
        { issuer: this.keycloakIssuer, algorithms: ["RS256"] },
        (err, decoded) => {
          if (err || !decoded || typeof decoded === "string") {
            reject(new UnauthorizedError("Invalid or expired Keycloak admin token"));
            return;
          }
          resolve(decoded as RawAdminJwtPayload);
        },
      );
    });
  }
}
