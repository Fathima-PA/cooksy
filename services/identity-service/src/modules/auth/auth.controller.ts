import type { Request, Response } from "express";
import { HttpStatus } from "../../enums/http-status.enum";
import type {
  ForgotPasswordInput,
  LoginInput,
  ResendOtpInput,
  ResetPasswordInput,
  SignupInput,
  VerifyOtpInput,
} from "./auth.schema";
import type { AuthService } from "./auth.service";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  public readonly signup = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.signup(req.body as SignupInput);
    res.status(HttpStatus.CREATED).json({
      success: true,
      message: "Account registered successfully. Please verify the OTP sent to your email.",
      data: result,
    });
  };

  public readonly login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body as LoginInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "Login successful",
      data: result,
    });
  };

  public readonly verifyOtp = async (req: Request, res: Response): Promise<void> => {
    await this.authService.verifyOtp(req.body as VerifyOtpInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "OTP verified successfully",
    });
  };

  public readonly resendOtp = async (req: Request, res: Response): Promise<void> => {
    await this.authService.resendOtp(req.body as ResendOtpInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "If the account exists, a new OTP has been sent",
    });
  };

  public readonly forgotPassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.forgotPassword(req.body as ForgotPasswordInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "If the account exists, a password reset OTP has been sent",
    });
  };

  public readonly resetPassword = async (req: Request, res: Response): Promise<void> => {
    await this.authService.resetPassword(req.body as ResetPasswordInput);
    res.status(HttpStatus.OK).json({
      success: true,
      message: "Password reset successful. Please log in with your new password.",
    });
  };
}
