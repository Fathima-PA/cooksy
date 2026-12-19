import type {
  AdminLoginResponse,
  AuthResponse,
  PaginationMeta,
  PublicUser,
  UserRole,
} from "../types/identity";

const BASE_URL = import.meta.env.VITE_IDENTITY_API_URL ?? "http://localhost:4001/api/v1";

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: PaginationMeta;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

export class IdentityApiClient {
  private async request<T>(path: string, options: RequestInit = {}): Promise<ApiEnvelope<T>> {
    const response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const payload = (await response.json()) as ApiEnvelope<T>;

    if (!response.ok || !payload.success) {
      const firstDetail = payload.error?.details?.[0]?.message;
      throw new Error(firstDetail ?? payload.error?.message ?? "Request failed");
    }

    return payload;
  }

  public async signup(body: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
    confirmPassword: string;
    role: Exclude<UserRole, "ADMIN">;
  }): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing signup response data");
    return res.data;
  }

  public async login(body: {
    email: string;
    password: string;
    expectedRole?: Exclude<UserRole, "ADMIN">;
  }): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing login response data");
    return res.data;
  }

  public async verifyOtp(body: {
    email: string;
    otp: string;
    purpose: "EMAIL_VERIFY" | "FORGOT_PASSWORD";
  }): Promise<string> {
    const res = await this.request<null>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return res.message ?? "OTP verified";
  }

  public async resendOtp(body: {
    email: string;
    purpose: "EMAIL_VERIFY" | "FORGOT_PASSWORD";
  }): Promise<string> {
    const res = await this.request<null>("/auth/otp/resend", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return res.message ?? "OTP resent";
  }

  public async forgotPassword(body: { email: string }): Promise<string> {
    const res = await this.request<null>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return res.message ?? "Verification code sent";
  }

  public async resetPassword(body: {
    email: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<string> {
    const res = await this.request<null>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return res.message ?? "Password reset successful";
  }

  public async adminLogin(body: { email: string; password: string }): Promise<AdminLoginResponse> {
    const res = await this.request<AdminLoginResponse>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!res.data) throw new Error("Missing admin login data");
    return res.data;
  }

  public async listUsers(
    adminToken: string,
    params: {
      page?: number;
      limit?: number;
      role?: string;
      search?: string;
      isEmailVerified?: string;
    },
  ): Promise<{ users: PublicUser[]; pagination: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.role) query.set("role", params.role);
    if (params.search) query.set("search", params.search);
    if (params.isEmailVerified) query.set("isEmailVerified", params.isEmailVerified);

    const res = await this.request<PublicUser[]>(`/admin/users?${query.toString()}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    return {
      users: res.data ?? [],
      pagination: res.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 },
    };
  }
}

export const identityApi = new IdentityApiClient();
