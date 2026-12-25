import { OtpPurpose } from "@prisma/client";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";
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

export class SmtpOtpSender implements IOtpSender {
  private readonly transporter: Transporter;

  constructor(private readonly logger: ILogger) {
    this.transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }

  public async sendOtp(payload: SendOtpPayload): Promise<void> {
    const isReset = payload.purpose === OtpPurpose.FORGOT_PASSWORD;
    const subject = isReset ? "Cooksy Password Reset Code" : "Verify Your Cooksy Email";
    const actionLabel = isReset ? "reset your password" : "verify your email address";
    const expiryMinutes = Math.max(1, Math.ceil(env.otpExpiresSeconds / 60));

    try {
      await this.transporter.sendMail({
        from: env.smtpFrom,
        to: payload.email,
        subject,
        text: `Hi ${payload.fullName},\n\nUse this OTP to ${actionLabel}: ${payload.otp}\n\nThis code expires in ${env.otpExpiresSeconds} seconds (~${expiryMinutes} min).\n\n- Cooksy Team`,
        html: `
          <div style="font-family: Arial, sans-serif; color: #1F2933;">
            <h2 style="color: #245C43;">Cooksy Verification Code</h2>
            <p>Hi <strong>${payload.fullName}</strong>,</p>
            <p>Use this OTP to ${actionLabel}:</p>
            <h1 style="color: #245C43; letter-spacing: 6px;">${payload.otp}</h1>
            <p>This code expires in <strong>${env.otpExpiresSeconds} seconds</strong> (~${expiryMinutes} min).</p>
            <p>If you didn't request this, you can safely ignore this email.</p>
          </div>
        `,
      });

      this.logger.info("OTP email sent via SMTP", {
        email: payload.email,
        purpose: payload.purpose,
      });
    } catch (error: unknown) {
      this.logger.error("Failed to send OTP email via SMTP", {
        email: payload.email,
        purpose: payload.purpose,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

export class CompositeOtpSender implements IOtpSender {
  constructor(private readonly senders: IOtpSender[]) {}

  public async sendOtp(payload: SendOtpPayload): Promise<void> {
    for (const sender of this.senders) {
      await sender.sendOtp(payload);
    }
  }
}
