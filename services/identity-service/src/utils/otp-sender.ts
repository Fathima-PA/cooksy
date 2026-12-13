import type { OtpPurpose } from "@prisma/client";
import type { ILogger } from "../config/logger";

export interface SendOtpPayload {
  email: string;
  fullName: string;
  otp: string;
  purpose: OtpPurpose;
}

export interface IOtpSender {
  sendOtp(payload: SendOtpPayload): Promise<void>;
}

export class DevConsoleOtpSender implements IOtpSender {
  constructor(private readonly logger: ILogger) {}

  public async sendOtp(payload: SendOtpPayload): Promise<void> {
    this.logger.info("OTP dispatched (dev console transport)", {
      email: payload.email,
      purpose: payload.purpose,
      otp: payload.otp,
    });
  }
}
