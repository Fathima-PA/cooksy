import type { Request, Response } from "express";
import { HttpStatus } from "../../enums/http-status.enum";
import type { KeycloakAdminClaims } from "../../utils/keycloak-auth.service";
import type { AdminLoginInput, ListUsersQuery } from "./admin.schema";
import type { AdminService } from "./admin.service";

export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  public readonly login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.adminService.login(req.body as AdminLoginInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "Admin authenticated via Keycloak",
      data: result,
    });
  };

  public readonly listUsers = async (req: Request, res: Response): Promise<void> => {
    const adminUser = res.locals.adminUser as KeycloakAdminClaims | undefined;
    const result = await this.adminService.listUsers(
      req.query as unknown as ListUsersQuery,
      adminUser?.email ?? "unknown",
    );

    res.status(HttpStatus.OK).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  };
}
