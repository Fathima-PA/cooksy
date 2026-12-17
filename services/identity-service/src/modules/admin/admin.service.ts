import type { ILogger } from "../../config/logger";
import type { IKeycloakAuthService, KeycloakLoginResult } from "../../utils/keycloak-auth.service";
import type { IAdminRepository, PaginatedUsersResult } from "./admin.repository.interface";
import type { AdminLoginInput, ListUsersQuery } from "./admin.schema";

export class AdminService {
  constructor(
    private readonly adminRepository: IAdminRepository,
    private readonly keycloakService: IKeycloakAuthService,
    private readonly logger: ILogger,
  ) {}

  public async login(input: AdminLoginInput): Promise<KeycloakLoginResult> {
    const result = await this.keycloakService.loginAdmin(input.email, input.password);
    this.logger.info("Admin logged in via Keycloak", {
      adminSub: result.admin.sub,
      email: result.admin.email,
    });
    return result;
  }

  public async listUsers(query: ListUsersQuery, adminEmail: string): Promise<PaginatedUsersResult> {
    this.logger.info("Admin requested user listing", {
      adminEmail,
      page: query.page,
      limit: query.limit,
      role: query.role,
    });
    return this.adminRepository.findUsers(query);
  }
}
