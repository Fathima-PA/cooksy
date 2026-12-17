import type { Prisma, PrismaClient } from "@prisma/client";
import type {
  AdminUserItem,
  IAdminRepository,
  PaginatedUsersResult,
} from "./admin.repository.interface";
import type { ListUsersQuery } from "./admin.schema";

export class PrismaAdminRepository implements IAdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findUsers(query: ListUsersQuery): Promise<PaginatedUsersResult> {
    const where: Prisma.UserWhereInput = {};

    if (query.role) {
      where.role = { name: query.role };
    }

    if (query.isEmailVerified !== undefined) {
      where.isEmailVerified = query.isEmailVerified;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          isEmailVerified: true,
          isPhoneVerified: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          role: {
            select: { name: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    const items: AdminUserItem[] = rows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      role: row.role.name,
      isEmailVerified: row.isEmailVerified,
      isPhoneVerified: row.isPhoneVerified,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}
