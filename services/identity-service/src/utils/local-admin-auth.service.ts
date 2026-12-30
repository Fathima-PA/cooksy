import { type PrismaClient, RoleName } from "@prisma/client";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error";
import type {
  IKeycloakAuthService,
  KeycloakAdminClaims,
  KeycloakLoginResult,
} from "./keycloak-auth.service";
import type { IPasswordHasher } from "./password-hasher";

interface LocalAdminJwtPayload {
  sub?: string;
  email?: string;
  roles?: string[];
}

export class LocalAdminAuthService implements IKeycloakAuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly passwordHasher: IPasswordHasher,
  ) {}

  public async loginAdmin(email: string, password: string): Promise<KeycloakLoginResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { role: true },
    });

    if (!user || !user.isActive || user.role.name !== RoleName.ADMIN) {
      throw new UnauthorizedError("Invalid admin credentials");
    }

    const passwordValid = await this.passwordHasher.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedError("Invalid admin credentials");
    }

    const admin: KeycloakAdminClaims = {
      sub: user.id,
      email: user.email,
      roles: [user.role.name],
    };

    const accessToken = jwt.sign(
      {
        sub: admin.sub,
        email: admin.email,
        roles: admin.roles,
      },
      env.jwtAccessSecret,
      {
        issuer: "cooksy-local-admin",
        expiresIn: env.jwtAccessTtlSeconds,
      },
    );

    return {
      accessToken,
      expiresIn: env.jwtAccessTtlSeconds,
      tokenType: "Bearer",
      admin,
    };
  }

  public async verifyAdminToken(token: string): Promise<KeycloakAdminClaims> {
    try {
      const decoded = jwt.verify(token, env.jwtAccessSecret, {
        issuer: "cooksy-local-admin",
      }) as LocalAdminJwtPayload;

      const roles = decoded.roles ?? [];
      if (!roles.includes("ADMIN")) {
        throw new ForbiddenError("Admin role is required to access this resource");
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
      if (error instanceof ForbiddenError) {
        throw error;
      }
      throw new UnauthorizedError("Invalid or expired local admin token");
    }
  }
}
