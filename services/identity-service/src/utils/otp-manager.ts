import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../config/env";

export interface IOtpManager {
  generateOtp(): string;
  hashOtp(otp: string): string;
  verifyOtp(plainOtp: string, storedHash: string): boolean;
}

export class CryptoOtpManager implements IOtpManager {
  public generateOtp(): string {
    return String(randomInt(100000, 1000000));
  }

  public hashOtp(otp: string): string {
    return createHmac("sha256", env.jwtAccessSecret).update(otp).digest("hex");
  }

  public verifyOtp(plainOtp: string, storedHash: string): boolean {
    const candidateHash = this.hashOtp(plainOtp);
    const candidateBuf = Buffer.from(candidateHash, "hex");
    const storedBuf = Buffer.from(storedHash, "hex");

    if (candidateBuf.length !== storedBuf.length) {
      return false;
    }

    return timingSafeEqual(candidateBuf, storedBuf);
  }
}
