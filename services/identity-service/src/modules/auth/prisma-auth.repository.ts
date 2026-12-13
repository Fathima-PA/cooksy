import type { PrismaClient, Role, RoleName } from "@prisma/client";
import type {
  CreateRefreshTokenData,
  CreateUserData,
  IAuthRepository,
  UserWithRole,
} from "./auth.repository.interface";

export class PrismaAuthRepository implements IAuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findUserByEmail(email: string): Promise<UserWithRole | null> {
    return this.prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });
  }

  public async findUserByPhone(phone: string): Promise<UserWithRole | null> {
    return this.prisma.user.findUnique({
      where: { phone },
      include: { role: true },
    });
  }

  public async findRoleByName(name: RoleName): Promise<Role | null> {
    return this.prisma.role.findUnique({
      where: { name },
    });
  }

  public async createUser(data: CreateUserData): Promise<UserWithRole> {
    return this.prisma.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        passwordHash: data.passwordHash,
        roleId: data.roleId,
      },
      include: { role: true },
    });
  }

  public async saveRefreshToken(data: CreateRefreshTokenData): Promise<void> {
    await this.prisma.refreshToken.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
      },
    });
  }
}
