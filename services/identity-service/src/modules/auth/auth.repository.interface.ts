import type { Role, RoleName, User } from "@prisma/client";

export interface UserWithRole extends User {
  role: Role;
}

export interface CreateUserData {
  fullName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  roleId: string;
}

export interface CreateRefreshTokenData {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface IAuthRepository {
  findUserByEmail(email: string): Promise<UserWithRole | null>;
  findUserByPhone(phone: string): Promise<UserWithRole | null>;
  findRoleByName(name: RoleName): Promise<Role | null>;
  createUser(data: CreateUserData): Promise<UserWithRole>;
  saveRefreshToken(data: CreateRefreshTokenData): Promise<void>;
}
