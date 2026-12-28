import { OtpChannel, OtpPurpose, type OtpVerification, type RoleName } from "@prisma/client";
import { env } from "../../config/env";
import type { ILogger } from "../../config/logger";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../../errors/app-error";
import type { IOtpManager } from "../../utils/otp-manager";
import type { IOtpSender } from "../../utils/otp-sender";
import type { IPasswordHasher } from "../../utils/password-hasher";
import type { ITokenManager } from "../../utils/token-manager";
import type { IAuthRepository, UserWithRole } from "./auth.repository.interface";
import type {
  ForgotPasswordInput,
  LoginInput,
  ResendOtpInput,
  ResetPasswordInput,
  SignupInput,
  VerifyOtpInput,
} from "./auth.schema";
import type { IOtpRepository } from "./otp.repository.interface";

export interface PublicUserDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: RoleName;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: Date;
}

export interface AuthResponseDto {
  user: PublicUserDto;
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  constructor(
    private readonly authRepository: IAuthRepository,
    private readonly otpRepository: IOtpRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenManager: ITokenManager,
    private readonly otpManager: IOtpManager,
    private readonly otpSender: IOtpSender,
    private readonly logger: ILogger,
  ) {}

  public async signup(input: SignupInput): Promise<AuthResponseDto> {
    const existingEmail = await this.authRepository.findUserByEmail(input.email);
    if (existingEmail) {
      throw new ConflictError("An account with this email already exists");
    }

    if (input.phone) {
      const existingPhone = await this.authRepository.findUserByPhone(input.phone);
      if (existingPhone) {
        throw new ConflictError("An account with this phone number already exists");
      }
    }

    const role = await this.authRepository.findRoleByName(input.role);
    if (!role) {
      throw new NotFoundError(`Role ${input.role} is not configured`);
    }

    const passwordHash = await this.passwordHasher.hash(input.password);

    const user = await this.authRepository.createUser({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      roleId: role.id,
    });

    await this.createAndSendOtp(user, OtpPurpose.EMAIL_VERIFY);
    const tokens = await this.issueAndStoreTokens(user);

    this.logger.info("User registered successfully", {
      userId: user.id,
      role: user.role.name,
    });

    return {
      user: this.toPublicUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  public async login(input: LoginInput): Promise<AuthResponseDto> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const passwordMatches = await this.passwordHasher.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError("Invalid email or password");
    }
    if (input.expectedRole && user.role.name !== input.expectedRole) {
      throw new ForbiddenError(
        `This account is registered as ${user.role.name}. Please sign in through the ${user.role.name} portal.`,
      );
    }
    const tokens = await this.issueAndStoreTokens(user);

    this.logger.info("User logged in", {
      userId: user.id,
      role: user.role.name,
    });

    return {
      user: this.toPublicUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  public async verifyOtp(input: VerifyOtpInput): Promise<void> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      throw new BadRequestError("Invalid or expired OTP");
    }

    if (input.purpose === OtpPurpose.EMAIL_VERIFY && user.isEmailVerified) {
      throw new BadRequestError("Email is already verified");
    }

    const otpRecord = await this.validateOtpAttempt(user.id, input.purpose, input.otp);

    if (input.purpose === OtpPurpose.EMAIL_VERIFY) {
      await this.otpRepository.consumeOtpAndVerifyEmail(otpRecord.id, user.id);
      this.logger.info("Email verified via OTP", { userId: user.id });
    }
  }

  public async resendOtp(input: ResendOtpInput): Promise<void> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      return;
    }

    if (input.purpose === OtpPurpose.EMAIL_VERIFY && user.isEmailVerified) {
      throw new BadRequestError("Email is already verified");
    }

    await this.enforceResendCooldown(user.id, input.purpose);
    await this.createAndSendOtp(user, input.purpose);
  }

  public async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      throw new NotFoundError("No account found with this email");
    }

    await this.enforceResendCooldown(user.id, OtpPurpose.FORGOT_PASSWORD);
    await this.createAndSendOtp(user, OtpPurpose.FORGOT_PASSWORD);
  }

  public async resetPassword(input: ResetPasswordInput): Promise<void> {
    const user = await this.authRepository.findUserByEmail(input.email);
    if (!user || !user.isActive) {
      throw new BadRequestError("Invalid or expired OTP");
    }

    const otpRecord = await this.validateOtpAttempt(user.id, OtpPurpose.FORGOT_PASSWORD, input.otp);
    const newPasswordHash = await this.passwordHasher.hash(input.newPassword);

    await this.otpRepository.consumeOtpAndResetPassword(otpRecord.id, user.id, newPasswordHash);
    this.logger.info("Password reset completed", { userId: user.id });
  }

  private async enforceResendCooldown(userId: string, purpose: OtpPurpose): Promise<void> {
    const latestOtp = await this.otpRepository.findLatestOtp(userId, purpose);
    if (!latestOtp) {
      return;
    }

    const secondsSinceLastOtp = Math.floor((Date.now() - latestOtp.createdAt.getTime()) / 1000);
    const remainingSeconds = env.otpResendCooldownSeconds - secondsSinceLastOtp;

    if (remainingSeconds > 0) {
      throw new TooManyRequestsError(
        `Please wait ${remainingSeconds} seconds before requesting another OTP`,
      );
    }
  }

  private async createAndSendOtp(user: UserWithRole, purpose: OtpPurpose): Promise<void> {
    const otp = this.otpManager.generateOtp();
    const otpHash = this.otpManager.hashOtp(otp);
    const expiresAt = new Date(Date.now() + env.otpExpiresSeconds * 1000);

    await this.otpRepository.replaceActiveOtp({
      userId: user.id,
      channel: OtpChannel.EMAIL,
      purpose,
      otpHash,
      expiresAt,
    });

    await this.otpSender.sendOtp({
      email: user.email,
      fullName: user.fullName,
      otp,
      purpose,
    });
  }

  private async validateOtpAttempt(
    userId: string,
    purpose: OtpPurpose,
    plainOtp: string,
  ): Promise<OtpVerification> {
    const otpRecord = await this.otpRepository.findLatestActiveOtp(userId, purpose);
    if (!otpRecord) {
      throw new BadRequestError("Invalid or expired OTP");
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      throw new BadRequestError("OTP has expired, please request a new one");
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new TooManyRequestsError("Maximum OTP attempts exceeded, please request a new OTP");
    }

    const isValid = this.otpManager.verifyOtp(plainOtp, otpRecord.otpHash);
    if (!isValid) {
      await this.otpRepository.incrementAttempts(otpRecord.id);
      throw new BadRequestError("Invalid OTP code");
    }

    return otpRecord;
  }

  private async issueAndStoreTokens(
    user: UserWithRole,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const tokens = this.tokenManager.generateTokens({
      sub: user.id,
      email: user.email,
      role: user.role.name,
    });

    await this.authRepository.saveRefreshToken({
      userId: user.id,
      tokenHash: this.tokenManager.hashToken(tokens.refreshToken),
      expiresAt: tokens.refreshExpiresAt,
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  private toPublicUser(user: UserWithRole): PublicUserDto {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role.name,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      createdAt: user.createdAt,
    };
  }
}
