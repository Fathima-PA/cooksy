import type { OtpChannel, OtpPurpose, OtpVerification } from "@prisma/client";

export interface CreateOtpData {
  userId: string;
  channel: OtpChannel;
  purpose: OtpPurpose;
  otpHash: string;
  expiresAt: Date;
}

export interface IOtpRepository {
  findLatestOtp(userId: string, purpose: OtpPurpose): Promise<OtpVerification | null>;
  findLatestActiveOtp(userId: string, purpose: OtpPurpose): Promise<OtpVerification | null>;
  replaceActiveOtp(data: CreateOtpData): Promise<OtpVerification>;
  incrementAttempts(otpId: string): Promise<OtpVerification>;
  consumeOtpAndVerifyEmail(otpId: string, userId: string): Promise<void>;
  consumeOtpAndResetPassword(otpId: string, userId: string, newPasswordHash: string): Promise<void>;
}
