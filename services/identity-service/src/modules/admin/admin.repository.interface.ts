import type { RoleName } from "@prisma/client";
import type { ListUsersQuery } from "./admin.schema";

export interface AdminUserItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: RoleName;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedUsersResult {
  items: AdminUserItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface IAdminRepository {
  findUsers(query: ListUsersQuery): Promise<PaginatedUsersResult>;
}
