export type UserRole = "CUSTOMER" | "SHOPKEEPER" | "DELIVERY_PARTNER" | "ADMIN";

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isActive?: boolean;
  createdAt: string;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export interface AdminLoginResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  admin: {
    sub: string;
    email: string;
    roles: string[];
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
