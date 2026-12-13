import type { OtpPurpose, OtpVerification, PrismaClient } from "@prisma/client";
import type { CreateOtpData, IOtpRepository } from "./otp.repository.interface";

export class PrismaOtpRepository implements IOtpRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findLatestOtp(userId: string, purpose: OtpPurpose): Promise<OtpVerification | null> {
    return this.prisma.otpVerification.findFirst({
      where: { userId, purpose },
      orderBy: { createdAt: "desc" },
    });
  }

  public async findLatestActiveOtp(
    userId: string,
    purpose: OtpPurpose,
  ): Promise<OtpVerification | null> {
    return this.prisma.otpVerification.findFirst({
      where: {
        userId,
        purpose,
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  public async replaceActiveOtp(data: CreateOtpData): Promise<OtpVerification> {
    return this.prisma.$transaction(async (tx) => {
      await tx.otpVerification.updateMany({
        where: {
          userId: data.userId,
          purpose: data.purpose,
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      });

      return tx.otpVerification.create({
        data: {
          userId: data.userId,
          channel: data.channel,
          purpose: data.purpose,
          otpHash: data.otpHash,
          expiresAt: data.expiresAt,
        },
      });
    });
  }

  public async incrementAttempts(otpId: string): Promise<OtpVerification> {
    return this.prisma.otpVerification.update({
      where: { id: otpId },
      data: { attempts: { increment: 1 } },
    });
  }

  public async consumeOtpAndVerifyEmail(otpId: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpId },
        data: { consumedAt: new Date() },
      });

      await tx.user.update({
        where: { id: userId },
        data: { isEmailVerified: true },
      });
    });
  }

  public async consumeOtpAndResetPassword(
    otpId: string,
    userId: string,
    newPasswordHash: string,
  ): Promise<void> {
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpId },
        data: { consumedAt: now },
      });

      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  }
}
