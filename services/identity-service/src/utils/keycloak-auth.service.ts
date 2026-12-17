import jwt, { type JwtHeader, type SigningKeyCallback } from "jsonwebtoken";
import jwksRsa, { type JwksClient } from "jwks-rsa";
import { env } from "../config/env";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";

export interface KeycloakAdminClaims {
  sub: string;
  email: string;
  roles: string[];
}

export interface KeycloakLoginResult {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  tokenType: string;
  admin: KeycloakAdminClaims;
}

export interface IKeycloakAuthService {
  loginAdmin(email: string, password: string): Promise<KeycloakLoginResult>;
  verifyAdminToken(token: string): Promise<KeycloakAdminClaims>;
}

interface KeycloakTokenApiResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

interface KeycloakJwtPayload {
  sub?: string;
  email?: string;
  preferred_username?: string;
  realm_access?: {
    roles?: string[];
  };
}

export class KeycloakAuthService implements IKeycloakAuthService {
  private readonly issuerUrl: string;
  private readonly tokenEndpoint: string;
  private readonly jwksClient: JwksClient;

  constructor() {
    this.issuerUrl = `${env.keycloakBaseUrl}/realms/${env.keycloakRealm}`;
    this.tokenEndpoint = `${this.issuerUrl}/protocol/openid-connect/token`;
    this.jwksClient = jwksRsa({
      jwksUri: `${this.issuerUrl}/protocol/openid-connect/certs`,
      cache: true,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }

  public async loginAdmin(email: string, password: string): Promise<KeycloakLoginResult> {
    const formData = new URLSearchParams({
      grant_type: "password",
      client_id: env.keycloakClientId,
      username: email,
      password,
    });

    const response = await fetch(this.tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });

    if (!response.ok) {
      throw new UnauthorizedError("Invalid admin credentials");
    }

    const tokenData = (await response.json()) as KeycloakTokenApiResponse;
    const adminClaims = await this.verifyAdminToken(tokenData.access_token);

    return {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      tokenType: tokenData.token_type,
      admin: adminClaims,
    };
  }

  public async verifyAdminToken(token: string): Promise<KeycloakAdminClaims> {
    const decoded = await this.verifyJwtSignature(token);
    const roles = decoded.realm_access?.roles ?? [];

    if (!roles.includes("ADMIN")) {
      throw new ForbiddenError("Admin role is required to access this resource");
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

  private verifyJwtSignature(token: string): Promise<KeycloakJwtPayload> {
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
        {
          issuer: this.issuerUrl,
          algorithms: ["RS256"],
        },
        (err, decoded) => {
          if (err || !decoded || typeof decoded === "string") {
            reject(new UnauthorizedError("Invalid or expired Keycloak admin token"));
            return;
          }
          resolve(decoded as KeycloakJwtPayload);
        },
      );
    });
  }
}
