import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../errors/app-error";
import type { IKeycloakAuthService } from "../utils/keycloak-auth.service";

export function createKeycloakAdminMiddleware(keycloakService: IKeycloakAuthService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.header("authorization");
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new UnauthorizedError("Missing or invalid Authorization Bearer token");
      }

      const token = authHeader.slice("Bearer ".length).trim();
      if (token.length === 0) {
        throw new UnauthorizedError("Bearer token cannot be empty");
      }

      const adminClaims = await keycloakService.verifyAdminToken(token);
      res.locals.adminUser = adminClaims;
      next();
    } catch (error) {
      next(error);
    }
  };
}
